@echo off
cd /d "%~dp0"
if not exist .venv (
    py -m venv .venv
    .venv\Scripts\python -m pip install -q -r requirements.txt
)
start "" .venv\Scripts\pythonw.exe main.py
