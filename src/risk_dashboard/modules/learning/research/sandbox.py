"""Only the dedicated worker has Docker access. No host files or secrets enter the container."""

import asyncio
import json
import uuid

IMAGE = "northstar-rosettex:1.0.10"


class Sandbox:
    def __init__(self):
        self.name = "northstar-paper-" + uuid.uuid4().hex

    async def command(self, args, data=b"", limit=4 * 1024 * 1024, timeout=120):
        try:
            proc = await asyncio.create_subprocess_exec(
                "docker",
                *args,
                stdin=asyncio.subprocess.PIPE,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.DEVNULL,
            )
        except FileNotFoundError as exc:
            raise ValueError("Worker chưa có Docker CLI.") from exc

        async def stream():
            async def send():
                try:
                    proc.stdin.write(data)
                    await proc.stdin.drain()
                except (BrokenPipeError, ConnectionResetError):
                    pass
                finally:
                    proc.stdin.close()

            async def read():
                result = bytearray()
                while chunk := await proc.stdout.read(65536):
                    if len(result) + len(chunk) > limit:
                        raise ValueError("Đầu ra từ bộ xử lý vượt giới hạn.")
                    result.extend(chunk)
                return bytes(result)

            _, out = await asyncio.gather(send(), read())
            return await proc.wait(), out

        try:
            return await asyncio.wait_for(stream(), timeout)
        finally:
            if proc.returncode is None:
                try:
                    proc.kill()
                except ProcessLookupError:
                    pass
                await proc.wait()

    async def __aenter__(self):
        args = [
            "run",
            "-d",
            "--rm",
            "--pull=never",
            "--name",
            self.name,
            "--network=none",
            "--read-only",
            "--cap-drop=ALL",
            "--security-opt=no-new-privileges",
            "--user=65534:65534",
            "--cpus=1",
            "--memory=768m",
            "--memory-swap=768m",
            "--pids-limit=96",
            "--ulimit",
            "nofile=256:256",
            "--log-driver=none",
            "--tmpfs",
            "/work:rw,nosuid,nodev,noexec,size=384m,mode=1777",
            "--tmpfs",
            "/tmp:rw,nosuid,nodev,noexec,size=128m,mode=1777",
            IMAGE,
            "sleep",
            "960",
        ]
        try:
            code, _ = await self.command(args, timeout=30)
            if code:
                raise ValueError(
                    "Worker không mở được sandbox. Kiểm tra Docker và image " + IMAGE + "."
                )
        except BaseException:
            await self.close()
            raise
        return self

    async def close(self):
        try:
            await self.command(["rm", "-f", self.name], timeout=15)
        except (OSError, ValueError, asyncio.TimeoutError):
            pass  # Container also has a hard lifetime and --rm.

    async def __aexit__(self, *args):
        cleanup = asyncio.create_task(self.close())
        try:
            await asyncio.shield(cleanup)
        except asyncio.CancelledError:
            await cleanup
            raise

    async def helper(self, command, data=b""):
        code, out = await self.command(
            ["exec", "-i", self.name, "python", "/opt/northstar/sandbox.py", command], data
        )
        try:
            obj = json.loads(out)
        except ValueError as exc:
            raise ValueError(
                "Bộ xử lý PDF không đọc được tài liệu trong giới hạn tài nguyên."
            ) from exc
        if code:
            raise ValueError(obj.get("error", "Tệp PDF không hợp lệ."))
        return obj

    async def joss_pdf_input(self):
        """Canonicalize JOSS embedded font encoding on a working copy only."""
        original, working = "/work/original.pdf", "/work/joss.pdf"
        try:
            code, _ = await self.command(
                ["exec", self.name, "pdftocairo", "-pdf", "-origpagesizes", original, working],
                timeout=60,
            )
            if code:
                return original
            text_pages = []
            for path in (original, working):
                code, raw = await self.command(
                    ["exec", self.name, "pdftotext", "-layout", "-enc", "UTF-8", path, "-"],
                    limit=3 * 1024 * 1024,
                    timeout=30,
                )
                if code:
                    return original
                # Preserve page boundaries, numeric and mathematical characters.
                text_pages.append(["".join(page.split()) for page in raw.decode().split("\f")])
            if any(text_pages[0]) and text_pages[0] == text_pages[1]:
                return working
        except (asyncio.TimeoutError, ValueError):
            pass
        return original

    async def rosettex(self, verb, *args):
        code, out = await self.command(
            ["exec", self.name, "rosettex", verb, *args, "--json"], timeout=200
        )
        try:
            result = json.loads(out)
        except ValueError as exc:
            raise ValueError(
                f"Rosettex {verb} bị gián đoạn. Kiểm tra toolchain và giới hạn bộ nhớ."
            ) from exc
        if code and result.get("state") != "needs_repair":
            raise ValueError(
                f"Rosettex {verb}: "
                + str(result.get("message") or result.get("error") or "lỗi tài liệu")[:350]
            )
        return result

    async def pdf(self):
        code, out = await self.command(
            ["exec", self.name, "cat", "/work/translated.pdf"], limit=32 * 1024 * 1024
        )
        if code or not out.startswith(b"%PDF-"):
            raise ValueError("Không đọc được PDF đã dịch.")
        return out
