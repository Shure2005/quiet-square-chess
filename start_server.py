from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import os

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)
class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.wasm': 'application/wasm', '.js': 'text/javascript'}

server = ThreadingHTTPServer(('127.0.0.1', 2207), Handler)
print('Quiet Square Chess is running at http://127.0.0.1:8000')
print('Press Ctrl+C to stop the server.')
try:
    server.serve_forever()
except KeyboardInterrupt:
    print('Server stopped.')
    server.server_close()
