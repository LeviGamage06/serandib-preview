"""Local static preview with HTTP byte ranges for MP4/MP3 seeking. No third-party packages."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse
import re

parser = argparse.ArgumentParser()
parser.add_argument('--port', type=int, default=3000)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1] / '_site'
if not (root / 'index.html').is_file():
    parser.error('Build _site first: python3 scripts/build.py --base-url http://localhost:3000/')

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(root), **kw)

    def media(self, head=False):
        path = Path(self.translate_path(self.path))
        if path.suffix not in ('.mp4', '.mp3') or not path.is_file():
            return False
        size = path.stat().st_size
        start, end = 0, size - 1
        header = self.headers.get('Range')
        if header:
            match = re.fullmatch(r'bytes=(\d*)-(\d*)', header)
            if not match or not any(match.groups()):
                self.invalid_range(size)
                return True
            first, last = match.groups()
            if first:
                start = int(first)
                end = min(int(last), end) if last else end
            else:
                length = int(last)
                start = max(0, size - length)
                if not length:
                    self.invalid_range(size)
                    return True
            if start > end or start >= size:
                self.invalid_range(size)
                return True
        self.send_response(206 if header else 200)
        self.send_header('Content-Type', self.guess_type(str(path)))
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Length', str(end - start + 1))
        if header:
            self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.end_headers()
        if not head:
            try:
                with path.open('rb') as stream:
                    stream.seek(start)
                    remaining = end - start + 1
                    while remaining:
                        data = stream.read(min(65536, remaining))
                        self.wfile.write(data)
                        remaining -= len(data)
            except (BrokenPipeError, ConnectionResetError):
                pass
        return True

    def invalid_range(self, size):
        self.send_response(416)
        self.send_header('Content-Range', f'bytes */{size}')
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        if not self.media():
            super().do_GET()

    def do_HEAD(self):
        if not self.media(head=True):
            super().do_HEAD()

print(f'Serandib preview: http://localhost:{args.port}/', flush=True)
ThreadingHTTPServer(('127.0.0.1', args.port), Handler).serve_forever()
