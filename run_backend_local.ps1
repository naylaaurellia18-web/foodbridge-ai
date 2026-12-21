Set-Location -LiteralPath $PSScriptRoot
python -m uvicorn backend.main:app --reload --port 8000
