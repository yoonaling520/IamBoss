# Read only the accessibility status of ChatGPT desktop sidebar items.
# No mouse, keyboard, focus change, transcript, or window title access.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$element = [System.Windows.Automation.AutomationElement]
$tree = [System.Windows.Automation.TreeScope]
$walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
$condition = [System.Windows.Automation.PropertyCondition]::new(
    $element::ControlTypeProperty, [System.Windows.Automation.ControlType]::StatusBar)

function Read-StudioSidebar {
    $ids = @(Get-Process -Name ChatGPT -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)
    if (!$ids.Count) { return @{state='absent';titles=@()} }
    $windows = $element::RootElement.FindAll($tree::Children,[System.Windows.Automation.Condition]::TrueCondition)
    $titles = [System.Collections.Generic.List[string]]::new()
    $state = 'unavailable'
    foreach ($window in $windows) {
        if ($window.Current.ProcessId -notin $ids) { continue }
        $items = $window.FindAll($tree::Descendants,$condition)
        if ($items.Count) { $state = 'ready' }
        foreach ($item in $items) {
            $button = $walker.GetParent($item)
            if (!$button -or $button.Current.ClassName -notmatch '(?:^|\s)sidebar-item(?:\s|$)') { continue }
            # English and localized versions of Working / In progress.
            if ($item.Current.Name -notmatch '^(Working|In progress|Running|Thinking|Generating|\u5de5\u4f5c\u4e2d|\u6b63\u5728\u5de5\u4f5c|\u8fdb\u884c\u4e2d|\u8fd0\u884c\u4e2d|\u601d\u8003\u4e2d|\u6b63\u5728\u601d\u8003|\u751f\u6210\u4e2d)$') { continue }
            $title = $button.Current.Name.Trim()
            if ($title.Length -gt 1024) { $title = $title.Substring(0,1024) }
            if ($title -and !$titles.Contains($title)) { $titles.Add($title) }
        }
    }
    return @{state=$state;titles=$titles.ToArray()}
}

while ([Console]::ReadLine() -eq 'poll') {
    # A window switch may detach the element between FindAll and GetParent.
    for ($attempt = 0; $attempt -lt 2; $attempt++) {
        try { $data = Read-StudioSidebar }
        catch { $data = @{state='unavailable';titles=@()} }
        if ($data.state -ne 'unavailable' -or $attempt -gt 0) { break }
        Start-Sleep -Milliseconds 120
    }
    [Console]::WriteLine((ConvertTo-Json -InputObject $data -Compress))
}
