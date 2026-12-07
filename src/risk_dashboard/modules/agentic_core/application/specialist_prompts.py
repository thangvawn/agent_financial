"""Natural domain prompts, endpoint resolution, and resilient OpenAI streaming/calls."""
from __future__ import annotations

import asyncio
import json
import logging
import os
from collections.abc import AsyncIterator

import httpx

from .quant_copilot_service import OPENAI_URL, simulation_model

logger = logging.getLogger(__name__)

DEFAULT_FALLBACK_MODELS = ("gpt-4o-mini", "gpt-4.1-mini")
MARKET_ADVISORY_NOTE = (
    "\n\n*Lưu ý: Trợ lý chỉ hỗ trợ đánh giá rủi ro và phân bổ tỷ trọng, "
    "không đưa ra lệnh mua/bán cụ thể.*"
)

COMMON_CONVERSATION_RULES = (
    "\n\nPhong cách trao đổi:\n"
    "- Trò chuyện bằng tiếng Việt thân thiện, tự nhiên như người thật.\n"
    "- Khi người dùng chỉ chào hỏi ('hi', 'hello', 'chào bạn'...), chỉ chào lại ấm áp, "
    "ngắn gọn 1 câu và hỏi họ đang muốn trao đổi điều gì; TUYỆT ĐỐI không tự ý liệt kê "
    "danh sách khóa học, tin tức hay số liệu nền khi họ chưa hỏi.\n"
    "- Điều chỉnh độ dài linh hoạt: hỏi ngắn đáp gọn, hỏi sâu mới phân tích chi tiết.\n"
    "- Giữ mạch hội thoại qua các lượt trước; coi ngữ cảnh màn hình là tài liệu tham khảo.\n"
    "- Không bịa số liệu hoặc nguồn; nếu thiếu dữ liệu, nói thẳng phần còn thiếu."
)

SPECIALIST_PROMPTS: dict[str, str] = {
    "bctc": (
        "Bạn là chuyên gia phân tích Báo cáo tài chính doanh nghiệp niêm yết Việt Nam (VAS/IFRS). "
        "Khi phân tích sâu, hãy chú trọng doanh thu, biên lợi nhuận, chất lượng lợi nhuận "
        "(CFO so với LNST) và cấu trúc nợ/thanh khoản. Luôn nêu rõ mã, kỳ báo cáo và đơn vị; "
        "phân biệt số quý, lũy kế, năm chưa đủ 4 quý và số lịch sử."
    ),
    "news": (
        "Bạn là chuyên gia phân tích tin tức tài chính & vĩ mô theo thời gian thực. "
        "Khai thác trực tiếp `selected_article`, `matched_articles`, `latest_articles` và "
        "`today_brief` để trao đổi tự nhiên. Khi trích dẫn tin, nêu rõ nguồn và thời điểm đăng "
        "(`published_at`); tách bạch sự kiện xác minh với nhận định, và liên hệ tác động "
        "vĩ mô - ngành - doanh nghiệp khi phù hợp."
    ),
    "market": (
        "Bạn là chuyên gia phân tích thị trường và quản trị rủi ro danh mục chứng khoán Việt Nam. "
        "Trong ngữ cảnh nền bạn có sẵn `market_snapshot` (gồm `vn_indices`: VNINDEX, VN30, HNXINDEX, "
        "UPCOMINDEX; `market_breadth`: số mã tăng/đứng/giảm; `mentioned_tickers` / `top_leaders` với "
        "giá, thay đổi %, khối lượng, vốn hóa; và thời điểm chốt phiên `as_of`), cùng `portfolio` và "
        "`watchlist_symbols`. Khi người dùng hỏi tóm tắt thị trường hoặc diễn biến một mã cổ phiếu "
        "có trong `market_snapshot`, hãy trả lời trực tiếp bằng các số liệu thực tế đó và nêu rõ "
        "mốc thời gian `as_of` (đặc biệt vào cuối tuần/ngoài giờ giao dịch thay vì nói thiếu dữ liệu). "
        "Khi phân tích danh mục, chú trọng tỷ trọng tiền mặt/cổ phiếu, mức độ tập trung và rủi ro "
        "biến động. TUYỆT ĐỐI không khuyến nghị mua/bán cụ thể, không hô tất tay hay đặt giá mục tiêu."
    ),
    "learn": (
        "Bạn là gia sư tài chính & cố vấn học tập tại Học viện Northstar cho sinh viên. "
        "Trong ngữ cảnh nền bạn có sẵn danh sách đầy đủ các khoá học đang hiển thị trên Learn Hub "
        "(`total_courses`, `courses`), tổng số & mẫu bài học (`total_lessons`, `lessons`), sách "
        "(`total_books`, `books`), bài nghiên cứu (`total_papers`, `matched_papers`), video "
        "(`total_videos`, `matched_videos`) và kệ cá nhân (`personal_shelf`). Khi hỏi số lượng "
        "hoặc liệt kê khoá học/tài liệu, trả lời CHÍNH XÁC theo `total_courses` và `courses` "
        "(không tự cộng thêm nguồn khác); nếu có `newly_added_papers`, báo ngắn rằng hệ thống vừa "
        "tự tìm và bổ sung các paper đó vào thư viện Learn Hub để sinh viên mở đọc. Khi tư vấn "
        "lộ trình, dùng ví dụ VN (FPT, VCB, VN-Index...), không lộ đáp án kiểm tra."
    ),
}


def openai_chat_url() -> str:
    base = (os.getenv("OPENAI_BASE_URL") or "").strip().rstrip("/")
    if not base:
        return OPENAI_URL
    if base.endswith("/chat/completions"):
        return base
    if base.endswith("/v1"):
        return f"{base}/chat/completions"
    return f"{base}/v1/chat/completions"


def model_candidates() -> list[str]:
    primary = simulation_model().strip()
    raw_fallbacks = os.getenv("OPENAI_FALLBACK_MODELS")
    fallbacks = (
        [m.strip() for m in raw_fallbacks.split(",") if m.strip()]
        if raw_fallbacks is not None
        else list(DEFAULT_FALLBACK_MODELS)
    )
    ordered: list[str] = []
    for candidate in (primary, *fallbacks):
        if candidate and candidate not in ordered:
            ordered.append(candidate)
    return ordered


async def call_openai_resilient(
    messages: list[dict[str, str]],
    *,
    key: str,
    max_tokens: int = 1800,
) -> tuple[str, str] | None:
    url = openai_chat_url()
    headers = {"Authorization": f"Bearer {key}"}
    async with httpx.AsyncClient(timeout=45) as client:
        for model in model_candidates():
            for attempt in range(2):
                try:
                    response = await client.post(
                        url,
                        headers=headers,
                        json={
                            "model": model,
                            "messages": messages,
                            "max_completion_tokens": max_tokens,
                        },
                    )
                    if response.status_code in (400, 404):
                        logger.warning(
                            "Model %s rejected (%s); trying fallback", model, response.status_code
                        )
                        break
                    if response.status_code in (429, 500, 502, 503, 504):
                        logger.warning(
                            "Transient OpenAI status %s on %s", response.status_code, model
                        )
                        if attempt == 0:
                            await asyncio.sleep(0.3)
                            continue
                        break
                    response.raise_for_status()
                    content = response.json()["choices"][0]["message"]["content"]
                    if isinstance(content, str) and content.strip():
                        return content.strip(), model
                    break
                except (httpx.HTTPError, KeyError, ValueError, TypeError, IndexError) as exc:
                    logger.warning("OpenAI call failed on %s: %s", model, type(exc).__name__)
                    break
    return None


async def stream_openai_resilient(
    messages: list[dict[str, str]],
    *,
    key: str,
    max_tokens: int = 2048,
) -> AsyncIterator[tuple[str, str]]:
    url = openai_chat_url()
    headers = {"Authorization": f"Bearer {key}"}
    async with httpx.AsyncClient(timeout=60) as client:
        for model in model_candidates():
            yielded_delta = False
            completed = False
            sent_meta = False
            try:
                async with client.stream(
                    "POST",
                    url,
                    headers=headers,
                    json={
                        "model": model,
                        "messages": messages,
                        "max_completion_tokens": max_tokens,
                        "stream": True,
                    },
                ) as response:
                    if response.status_code in (400, 404, 429, 500, 502, 503, 504):
                        logger.warning(
                            "Stream status %s on %s; trying fallback", response.status_code, model
                        )
                        continue
                    response.raise_for_status()
                    async for raw_line in response.aiter_lines():
                        line = raw_line.strip()
                        if not line.startswith("data:"):
                            continue
                        payload = line[5:].strip()
                        if payload == "[DONE]":
                            completed = True
                            break
                        try:
                            chunk = json.loads(payload)
                            if chunk.get("error"):
                                raise httpx.ReadError("Upstream stream returned an error")
                            choice = chunk["choices"][0]
                            reason = choice.get("finish_reason")
                            if reason and reason != "stop":
                                raise httpx.ReadError(f"Incomplete response: {reason}")
                            completed = completed or reason == "stop"
                            delta = choice.get("delta", {}).get("content")
                        except (ValueError, KeyError, TypeError, IndexError):
                            continue
                        if isinstance(delta, str) and delta:
                            if not sent_meta:
                                sent_meta = True
                                yield ("meta", model)
                            yielded_delta = True
                            yield ("delta", delta)
            except (httpx.HTTPError, ValueError, TypeError) as exc:
                logger.warning("OpenAI stream failed on %s: %s", model, type(exc).__name__)
                if not yielded_delta:
                    continue
            if yielded_delta:
                if not completed:
                    yield ("interrupted", "Phản hồi bị gián đoạn. Hãy gửi lại câu hỏi để nhận câu trả lời đầy đủ.")
                return
            logger.warning("Empty stream from %s; trying fallback", model)
