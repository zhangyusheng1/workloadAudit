param(
    [string]$Base = "main",
    [string]$Head = "",
    [string]$Title = "",
    [string]$Body = ""
)

function Clear-InvalidProxyForGitHubCli {
    $invalidProxyValues = @(
        "http://127.0.0.1:9",
        "https://127.0.0.1:9"
    )

    foreach ($envName in @("HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy")) {
        $currentValue = [Environment]::GetEnvironmentVariable($envName)
        if ($null -ne $currentValue -and $invalidProxyValues -contains $currentValue.Trim()) {
            [Environment]::SetEnvironmentVariable($envName, $null)
            Remove-Item "Env:$envName" -ErrorAction SilentlyContinue
        }
    }
}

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

Clear-InvalidProxyForGitHubCli
gh pr create --base $Base --head $Head --title $Title --body $Body
