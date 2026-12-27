"""Đồng bộ dự án giữa máy này và VPS bằng git qua SSH (remote tên "cloud")."""
import os, re, shlex, subprocess, time


def run(root, *args, check=True):
    env = dict(os.environ, GIT_TERMINAL_PROMPT="0", GIT_SSH_COMMAND="ssh -o BatchMode=yes")
    done = subprocess.run(args, cwd=root, env=env, capture_output=True, text=True, encoding="utf-8",
                          errors="replace", timeout=600, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    if check and done.returncode:
        raise RuntimeError((done.stderr or done.stdout).strip()[-600:])
    return done


def sync(root):
    url = run(root, "git", "remote", "get-url", "cloud", check=False).stdout.strip()
    if ":" not in url:
        return "Chưa cấu hình cloud. Trong dự án chạy: git remote add cloud cloud-agentdesk:projects/TenDuAn"
    host, path = url.split(":", 1)
    ssh = lambda command: run(root, "ssh", "-o", "BatchMode=yes", host, command).stdout.strip()
    there = f"cd {shlex.quote(path)}"
    branch = run(root, "git", "branch", "--show-current").stdout.strip()
    if not branch:
        return "Dự án chưa ở trên nhánh git nào."
    new_files = run(root, "git", "ls-files", "--others", "--cached", "--exclude-standard").stdout.splitlines()
    if any(re.search(r"(^|/)\.env(?!\.example)[^/]*$", f) for f in new_files):
        return "Dừng lại: có tệp .env sẽ bị đẩy lên. Hãy thêm .env* vào .gitignore (và gỡ khỏi git nếu đã commit)."
    if any(re.search(r"(^|/)\.agentde[sc]k(-images)?(/|$)", f, re.I) for f in new_files):
        return "Dừng lại: có tệp điều phối .agentdesk sẽ bị đẩy lên Git. Hãy gỡ khỏi git (git rm -r --cached .agentdesk)."
    run(root, "git", "add", "-A")
    if run(root, "git", "diff", "--cached", "--quiet", check=False).returncode:
        run(root, "git", "commit", "-m", f"Đồng bộ từ máy tính {time.strftime('%d/%m %H:%M')}")
    new = ssh(f"mkdir -p {shlex.quote(path)} && {there} && (test -d .git || (git init -q && git symbolic-ref HEAD refs/heads/_trong))"
              " && git config receive.denyCurrentBranch updateInstead && (git rev-parse -q --verify HEAD >/dev/null || echo NEW)") == "NEW"
    if not new:
        remote_branch = ssh(f"{there} && git branch --show-current")
        if remote_branch != branch:
            return f"VPS đang ở nhánh {remote_branch}, máy này ở nhánh {branch}. Hãy chuyển về cùng một nhánh."
        ssh(f"{there} && git add -A && (git diff --cached --quiet || git commit -qm 'Đồng bộ từ VPS')")
        pulled = run(root, "git", "pull", "--no-rebase", "--no-edit", "cloud", branch, check=False)
        if pulled.returncode:
            run(root, "git", "merge", "--abort", check=False)
            return "Chưa đồng bộ: hai bên sửa trùng chỗ hoặc kéo về bị lỗi.\n" + (pulled.stdout + pulled.stderr)[-500:]
    run(root, "git", "push", "cloud", branch)
    if new:
        ssh(f"{there} && git checkout -q -f {shlex.quote(branch)}")
    return "Đã đồng bộ xong."
