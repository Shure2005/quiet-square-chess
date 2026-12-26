from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import argparse
import os
import socket
import sys

ROOT = Path(__file__).resolve().parent


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".wasm": "application/wasm",
        ".js": "text/javascript",
        ".mjs": "text/javascript",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


def port_is_free(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            s.bind(("127.0.0.1", port))
            return True
        except OSError:
            return False


def main() -> int:
    parser = argparse.ArgumentParser(description="Quiet Square Chess local server")
    parser.add_argument("--port", type=int, default=8000, help="Port to serve on (default: 8000)")
    args = parser.parse_args()

    os.chdir(ROOT)
    port = args.port
    if not port_is_free(port):
        print(f"Port {port} is busy; trying {port + 1}.")
        port += 1
        if not port_is_free(port):
            print(f"Port {port} is also busy. Pass --port <number> to choose a different port.")
            return 1

    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"Quiet Square Chess is running at http://127.0.0.1:{port}/index.html")
    print("Press Ctrl+C to stop the server.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())