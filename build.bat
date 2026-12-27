@echo off
cd /d "%~dp0"
if not exist .venv py -m venv .venv
.venv\Scripts\python -m pip install -q -r requirements.txt pyinstaller
.venv\Scripts\pyinstaller --noconfirm --noconsole --name AgentDesk --add-data "ui;ui" --collect-all winpty main.py
pause
