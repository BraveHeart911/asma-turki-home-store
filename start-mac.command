#!/bin/sh
cd "$(dirname "$0")"
(sleep 1; open http://localhost:8123) &
python3 -m http.server 8123 -d site
