"""DNS validation shared by server-side learning document importers."""

import ipaddress
import socket

from fastapi import HTTPException


def _parse_ip(raw_ip: str) -> ipaddress.IPv4Address | ipaddress.IPv6Address | None:
    cleaned = raw_ip.split("%", 1)[0].strip()
    if not cleaned:
        return None
    try:
        return ipaddress.ip_address(cleaned)
    except ValueError:
        return None


def public_addresses(hostname: str) -> list[str]:
    try:
        infos = socket.getaddrinfo(hostname, None)
    except socket.gaierror as exc:
        raise HTTPException(502, "Chưa kết nối được nguồn tài liệu.") from exc
    if not infos:
        raise HTTPException(502, "Chưa kết nối được nguồn tài liệu.")
    ips: list[str] = []
    for info in infos:
        parsed_ip = _parse_ip(info[4][0])
        if parsed_ip is None or not parsed_ip.is_global:
            raise HTTPException(400, "Host nguồn không được phép.")
        ip_str = str(parsed_ip)
        if ip_str not in ips:
            ips.append(ip_str)
    if not ips:
        raise HTTPException(400, "Host nguồn không được phép.")
    return ips
