"""Adapt frozen GUI observations to the actual UI; never edit application files.

WinForms exposes ValuePattern on ComboBox itself. SelectionPattern is delegated
to the child list, so requesting it from the combo fails before the update click.
The supported pattern still reads the actual selected Arabic All label. The
execution log starts collapsed, so expose it with its real details button before
reading it. Every original assertion/update invocation remains byte-for-byte intact.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

PROGRAM = Path('Tests/SchoolSetup/UpgradeWizard736/Program.cs')
PROJECT = Path('Tests/SchoolSetup/UpgradeWizard736/UpgradeWizard736.csproj')
PROGRAM_SHA256 = '8bd2c90c14ee59da34a161b7e10c55cfd87d501b4797f9d523966b4ae0190e29'
PROJECT_SHA256 = '5e73bdbac95271fb832c82a0271109ada8c0a3cfdf531a1312b57c7fc629673d'
ANCHOR = '''            var selected = ((SelectionPattern)scope.GetCurrentPattern(SelectionPattern.Pattern)).Current.GetSelection();
            Check(selected.Length == 1 && selected[0].Current.Name == "تحديث البرنامج والمزامنة", "All components remain the selected update scope");'''.encode('utf-8')
REPLACEMENT = '''            var selected = ((ValuePattern)scope.GetCurrentPattern(ValuePattern.Pattern)).Current.Value;
            Check(selected == "تحديث البرنامج والمزامنة", "All components remain the selected update scope");'''.encode('utf-8')
LOG_ANCHOR = b'        var oldLog = Log(window);'
LOG_REPLACEMENT = '''        var existingLog = window.FindFirst(TreeScope.Descendants, new PropertyCondition(AutomationElement.AutomationIdProperty, "setupLog"));
        if (existingLog is null || existingLog.Current.IsOffscreen)
        {
            var details = Find(window, "toggleSetupLog");
            if (!details.Current.IsEnabled || details.Current.IsOffscreen || details.Current.Name != "عرض التفاصيل")
                throw new IOException("The real execution-log details button is not ready.");
            ((InvokePattern)details.GetCurrentPattern(InvokePattern.Pattern)).Invoke();
            Wait(() =>
            {
                var visibleLog = window.FindFirst(TreeScope.Descendants, new PropertyCondition(AutomationElement.AutomationIdProperty, "setupLog"));
                return visibleLog != null && !visibleLog.Current.IsOffscreen;
            }, 20, "Visible native execution log after opening actual details");
            if (Find(window, "toggleSetupLog").Current.Name != "إخفاء التفاصيل")
                throw new IOException("The actual execution-log details did not expand.");
        }
        var oldLog = Log(window);'''.encode('utf-8')


def digest(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def adapt_source(source: bytes) -> bytes:
    if digest(source) != PROGRAM_SHA256 or source.count(ANCHOR) != 1 or source.count(LOG_ANCHOR) != 1:
        raise ValueError('The native GUI adapter requires the exact frozen original test.')
    adapted = source.replace(ANCHOR, REPLACEMENT, 1).replace(LOG_ANCHOR, LOG_REPLACEMENT, 1)
    restored = adapted.replace(LOG_REPLACEMENT, LOG_ANCHOR, 1).replace(REPLACEMENT, ANCHOR, 1)
    if restored != source:
        raise ValueError('The adapter changed more than the live scope/log UI observations.')
    return adapted


def prepare(source_root: Path, output: Path) -> dict:
    source_root, output = source_root.resolve(), output.resolve()
    if output == source_root or source_root in output.parents:
        raise ValueError('Generate the test in a separate temporary directory, outside application source.')
    if output.exists():
        raise ValueError('The generated native GUI test directory must be new.')
    original = (source_root / PROGRAM).read_bytes()
    project = (source_root / PROJECT).read_bytes()
    if digest(project) != PROJECT_SHA256:
        raise ValueError('The original native GUI test project differs from the frozen input.')
    adapted = adapt_source(original)
    output.mkdir(parents=True)
    (output / 'Program.cs').write_bytes(adapted)
    (output / PROJECT.name).write_bytes(project)
    report = {
        'format': 1,
        'purpose': 'native-wizard737-winforms-ui-observation',
        'originalHarnessSha256': digest(original),
        'adaptedHarnessSha256': digest(adapted),
        'projectSha256': digest(project),
        'observationPattern': 'ValuePattern.Current.Value',
        'expectedActualScopeLabel': 'تحديث البرنامج والمزامنة',
        'onlyScopeAndLogVisibilityAdapted': True,
        'actualLogDetailsButtonRequiredWhenCollapsed': True,
        'logControl': 'setupLog',
        'logToggleControl': 'toggleSetupLog',
        'collapsedLogLabel': 'عرض التفاصيل',
        'expandedLogLabel': 'إخفاء التفاصيل',
        'nativeExecutionPerformed': False,
    }
    (output / 'UPGRADE_WIZARD737_ADAPTER.json').write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return report


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source-root', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    # Redirected Python stdout on Windows can use an ANSI code page. Preserve
    # Arabic in the UTF-8 evidence file, and emit portable JSON escapes here.
    print(json.dumps(prepare(args.source_root, args.output)))


if __name__ == '__main__':
    main()
