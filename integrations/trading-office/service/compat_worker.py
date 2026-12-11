"""Use the Chat Completions protocol for providers exposing that compatibility API."""
from dataclasses import replace

from tradingagents.llm_clients.openai_client import (
    OPENAI_COMPATIBLE_PROVIDERS,
    LocalCompatibleChatOpenAI,
)
from tradingagents.office.worker import main


class OfficeChatCompletions(LocalCompatibleChatOpenAI):
    use_responses_api: bool | None = False


if __name__ == "__main__":
    name = "openai_compatible"
    OPENAI_COMPATIBLE_PROVIDERS[name] = replace(
        OPENAI_COMPATIBLE_PROVIDERS[name], chat_class=OfficeChatCompletions
    )
    raise SystemExit(main())
