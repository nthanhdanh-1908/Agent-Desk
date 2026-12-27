"""Keep existing AgentDesk data when upgrading from AgentDeck."""
from pathlib import Path

_LEGACY = {
    "AgentDesk": "AgentDeck",
    ".agentdesk": ".agentdeck",
    ".agentdesk-images": ".agentdeck-images",
}


def data_dir(root, name):
    target = Path(root) / name
    old = target.with_name(_LEGACY[name])
    if not target.exists() and old.is_dir() and not old.is_symlink():
        try:
            old.rename(target)
        except OSError:
            # A running Windows instance may still hold the directory open.
            if not target.exists():
                return old
    return target
