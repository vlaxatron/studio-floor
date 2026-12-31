"""Short activity labels from metadata, never from transcripts or tool arguments."""

import re


def clean(value):
    if not isinstance(value, str):
        return ""
    text = " ".join(value.split())
    if text.lower() in {
        "bot chat",
        "new chat",
        "untitled",
        "new thread",
        "new session",
        "subagent",
        "starting new turn",
    }:
        return ""
    text = re.split(
        r"(?i)\b(?:api[_ -]?key|token|password|secret|authorization|bearer|passphrase|credential|sk-[\w-]+)\b|[<{`]",
        text,
    )[0]
    text = re.sub(r"\S*(?:[/\\@=]|[a-zA-Z0-9_-]{25}|\d{6})\S*", "", text)
    text = " ".join(text.split()).strip(" -:·")
    return text if len(text) <= 88 else text[:85].rsplit(" ", 1)[0] + "…"


ACTIONS = {
    "terminal": "Shell command",
    "execute_code": "Running code",
    "web_search": "Searching the web",
    "web_extract": "Reading web pages",
    "patch": "Editing files",
    "write_file": "Writing files",
    "read_file": "Reading files",
    "search_files": "Searching files",
    "skill_view": "Reading a guide",
    "browser_exec": "Browser work",
    "image_generate": "Generating an image",
    "vision_analyze": "Checking an image",
    "delegate_task": "Delegating work",
    "message_agent": "Coordinating agents",
    "commandExecution": "Shell command",
    "collabAgentToolCall": "Coordinating agents",
    "webSearch": "Web search",
    "imageGeneration": "Generating an image",
    "imageView": "Checking an image",
    "fileChange": "Editing files",
    "mcpToolCall": "Using a connected tool",
    "subAgentActivity": "Delegating work",
    "contextCompaction": "Updating context",
    "agentMessage": "Writing a reply",
}
