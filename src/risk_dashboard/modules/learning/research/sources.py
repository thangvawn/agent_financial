"""Resolve supported public identifiers to fixed HTTPS origins. Never proxy arbitrary URLs."""

import asyncio
import re
from urllib.parse import urljoin, urlsplit

import httpx
from bs4 import BeautifulSoup
from fastapi import HTTPException

from risk_dashboard.modules.learning.infrastructure.public_hosts import public_addresses

from .joss_text import jats_to_tex
from .settings import MAX_BYTES

ARXIV = r"(?:\d{4}\.\d{4,5}|[a-z][a-z.\-]+/\d{7})(?:v[1-9]\d*)?"
JOSS = r"10\.21105/joss\.\d{5}"
FED = r"https://www\.federalreserve\.gov/econres/(feds|ifdp)/[a-z0-9][a-z0-9-]*\.htm"
HOSTS = {
    "www.federalreserve.gov",
    "arxiv.org",
    "export.arxiv.org",
    "joss.theoj.org",
    "theoj.org",
    "www.theoj.org",
}


def normalize(value: str) -> str:
    value = value.strip()
    for prefix in ("https://doi.org/", "doi:", "arXiv:", "arxiv:"):
        if value.startswith(prefix):
            value = value[len(prefix) :]
            break
    if value.lower().startswith("10.48550/arxiv."):
        value = value[len("10.48550/arxiv.") :]
    if re.fullmatch(FED, value):
        return "fed:" + value
    match = re.fullmatch(
        r"https://(?:www\.)?arxiv\.org/(?:abs|pdf)/(" + ARXIV + r")(?:\.pdf)?/?", value
    )
    if match:
        value = match[1]
    if re.fullmatch(ARXIV, value):
        return "arxiv:" + value
    match = re.fullmatch(r"https://joss\.theoj\.org/papers/(" + JOSS + r")(?:\.pdf)?", value)
    if match:
        value = match[1]
    if re.fullmatch(JOSS, value):
        return "doi:" + value
    raise ValueError(
        "Hỗ trợ arXiv, DOI JOSS và trang bài nghiên cứu FEDS/IFDP của Federal Reserve. "
        "Với nguồn khác, hãy tải PDF được phép sử dụng."
    )


async def download(client, url, limit=MAX_BYTES):
    for _ in range(5):
        parts = urlsplit(url)
        # Only a journal-published artifact under this exact repository and DOI
        # path is eligible for the optional full-text XML route.
        journal_xml = (
            parts.netloc == "raw.githubusercontent.com"
            and not parts.query
            and not parts.fragment
            and re.fullmatch(
                r"/openjournals/joss-papers/master/joss\.(\d{5})/10\.21105\.joss\.\1\.jats",
                parts.path,
            )
        )
        if (
            parts.scheme != "https"
            or (parts.netloc not in HOSTS and not journal_xml)
            or parts.username
            or parts.password
        ):
            raise ValueError("Nguồn chuyển hướng đến địa chỉ không được hỗ trợ.")
        try:
            addresses = await asyncio.to_thread(public_addresses, parts.hostname)
        except HTTPException as exc:
            raise ValueError("Không phân giải được địa chỉ công khai của nguồn.") from exc
        ip = next((value for value in addresses if ":" not in value), addresses[0])
        pinned = httpx.URL(url).copy_with(host=ip)
        async with client.stream(
            "GET",
            pinned,
            headers={"Host": parts.hostname, "Accept-Encoding": "identity"},
            extensions={"sni_hostname": parts.hostname},
        ) as response:
            if response.is_redirect:
                url = urljoin(url, response.headers.get("location", ""))
                continue
            response.raise_for_status()
            if response.headers.get("content-encoding", "identity").lower() != "identity":
                raise ValueError("Nguồn không hỗ trợ tải tài liệu trực tiếp.")
            data = bytearray()
            async for chunk in response.aiter_bytes(65536):
                if len(data) + len(chunk) > limit:
                    raise ValueError("Tài liệu vượt giới hạn dung lượng.")
                data.extend(chunk)
            return bytes(data)
    raise ValueError("Nguồn chuyển hướng quá nhiều lần.")


async def joss_fulltext(client, doi):
    """Use optional full article XML released by the journal, never a Crossref abstract."""
    if not re.fullmatch(JOSS, doi):
        return None
    number = doi.rsplit(".", 1)[1]
    url = (
        f"https://raw.githubusercontent.com/openjournals/joss-papers/master/"
        f"joss.{number}/10.21105.joss.{number}.jats"
    )
    try:
        xml = await download(client, url, 512 * 1024)
    except (httpx.HTTPError, ValueError):
        return None
    return jats_to_tex(xml, doi)


async def fetch(source):
    kind, value = source.split(":", 1)
    async with httpx.AsyncClient(
        timeout=25,
        trust_env=False,
        follow_redirects=False,
        limits=httpx.Limits(max_keepalive_connections=0),
    ) as client:
        if kind == "fed":
            match = re.fullmatch(FED, value)
            if not match:
                raise ValueError("Trang bài nghiên cứu Federal Reserve không hợp lệ.")
            html = BeautifulSoup(await download(client, value, 2 * 1024 * 1024), "html.parser")
            link = html.select_one('meta[name="citation_pdf_url"][content]')
            pdf_url = urljoin(value, link["content"]) if link else ""
            allowed_pdf = (
                rf"https://www\.federalreserve\.gov/econres/{match[1]}/files/[a-zA-Z0-9_-]+\.pdf"
            )
            if not re.fullmatch(allowed_pdf, pdf_url):
                raise ValueError(
                    "Trang nguồn chưa cung cấp PDF công khai. Hãy tải lên bản PDF bạn được phép sử dụng."
                )
            meta = {
                "url": value,
                "authors": [
                    m["content"].strip()
                    for m in html.select('meta[name="citation_author"][content]')
                ][:100],
            }
            title = html.select_one('meta[name="citation_title"][content]')
            if title:
                meta["title"] = title["content"].strip()[:240]
            return await download(client, pdf_url), None, meta
        if kind == "doi":
            url = "https://joss.theoj.org/papers/" + value
            pdf = await download(client, url + ".pdf")
            tex = await joss_fulltext(client, value)
            return (
                pdf,
                tex,
                {"doi": value, "url": url, "source_format": "joss_jats" if tex else "pdf"},
            )
        url = "https://arxiv.org/abs/" + value
        html = BeautifulSoup(await download(client, url, 2 * 1024 * 1024), "html.parser")

        def meta(key):
            return [m["content"].strip()[:800] for m in html.select(f'meta[name="{key}"][content]')]

        version = value
        history = html.select_one(".submission-history")
        versions = re.findall(r"\[v(\d+)\]", history.get_text(" ", strip=True)) if history else []
        if not re.search(r"v\d+$", value) and versions:
            version += "v" + versions[-1]
        metadata = {
            "arxiv": version,
            "url": "https://arxiv.org/abs/" + version,
            "authors": meta("citation_author")[:100],
        }
        license_link = html.select_one(".abs-license a[href]")
        if license_link:
            metadata["license"] = license_link["href"][:300]
        titles = meta("citation_title")
        if titles:
            metadata["title"] = titles[0][:240]
        dates = meta("citation_date")
        if dates and re.match(r"^\d{4}", dates[0]):
            metadata["year"] = int(dates[0][:4])
        abstract = html.select_one("blockquote.abstract")
        if abstract:
            metadata["abstract"] = (
                abstract.get_text(" ", strip=True).removeprefix("Abstract:").strip()[:4000]
            )
        pdf = await download(client, "https://arxiv.org/pdf/" + version)
        try:
            tex = await download(client, "https://arxiv.org/src/" + version)
            if tex.startswith((b"%PDF", b"<!DOCTYPE", b"<html")):
                tex = None
        except (httpx.HTTPError, ValueError):
            # The PDF is already available. Failure of the optional TeX fetch
            # should not discard it or force the learner to re-import the paper.
            tex = None
        if tex is None:
            metadata["source_note"] = (
                "Nguồn LaTeX chưa tải được; tác vụ sử dụng PDF công khai của arXiv."
            )
        return pdf, tex, metadata
