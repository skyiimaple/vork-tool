#!/usr/bin/env bash
set -euo pipefail
if [[ "${SSH_ORIGINAL_COMMAND:-}" =~ ^deploy\ ([a-f0-9]{40})$ ]]; then
  exec sudo -n /usr/local/sbin/vork-tool-deploy "${BASH_REMATCH[1]}"
fi
printf '%s\n' 'Only deploy <commit-sha> is allowed' >&2
exit 2
