param(
    [string]$Base = "main",
    [string]$Head = "",
    [string]$Title = "",
    [string]$Body = ""
)

$currentBranch = git branch --show-current

if ([string]::IsNullOrWhiteSpace($Head)) {
    $Head = $currentBranch.Trim()
}

if ([string]::IsNullOrWhiteSpace($Title)) {
    throw "PR 标题不能为空。"
}

if ([string]::IsNullOrWhiteSpace($Body)) {
    throw "PR 内容不能为空。"
}

npm run check
if ($LASTEXITCODE -ne 0) {
    throw "质量门禁未通过，终止自动 PR。"
}

gh pr create --base $Base --head $Head --title $Title --body $Body
