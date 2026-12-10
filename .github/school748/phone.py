"""Verify a 737 to 748 upgrade on a disposable emulator, then a clean cold start."""
from pathlib import Path
import json, os, runpy
tools = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'school737/owner737.py'))
adb, require, details, start = [tools[k] for k in ('adb', 'require', 'details', 'start')]
pkg = tools['PACKAGE']
tmp = Path(os.environ['RUNNER_TEMP'])
out = tmp/'phone748-proof'
out.mkdir()
first, second = [next((tmp/('signed'+code)).glob('*.apk')) for code in ('737','748')]
require(os.getenv('GITHUB_ACTIONS')=='true' and adb('get-serialno').strip().startswith('emulator-'), 'Disposable Actions emulator required')
require('1' in [adb('shell','getprop',p).strip() for p in ('ro.kernel.qemu','ro.boot.qemu')], 'Expected virtual device')
require(pkg not in adb('shell','pm','list','packages',pkg),'Expected a clean emulator')
adb('root')
adb('wait-for-device')
require('Success' in adb('install',first),'Baseline install failed')
identity=details(737)
runs=[start(737,'baseline',out)]
adb('shell','am','force-stop',pkg)
cache='/data/user/0/'+pkg+'/cache'
stage=cache+'/IndependentRestore574-'+'9'*32+'.smedb'
keep=cache+'/school-qa-preserve.smedb'
adb('shell','dd','if=/dev/zero','of='+stage,'bs=1048576','count=400')
adb('shell','touch',keep)
require(adb('shell','stat','-c','%s',stage).strip()==str(400*1024*1024),'400 MiB fixture missing')
saved=tools['data_hashes']()
require('Success' in adb('install','-r',second),'Upgrade failed')
require(details(748)==identity and saved==tools['data_hashes'](),'Upgrade did not preserve identity and private files')
require(tools['installed_sha']()==tools['file_sha'](second),'Installed APK digest changed')
for phase in ('updated','cold-updated','fresh','cold-fresh'):
    if phase=='fresh':
        require('Success' in adb('uninstall',pkg),'Removing synthetic installation failed')
        require('Success' in adb('install',second),'Fresh install failed')
        details(748)
    runs.append(start(748,phase,out))
    if phase=='updated':
        require(adb('shell','sh','-c',f'"test ! -e {stage} && test -f {keep} && echo CLEAN"').strip()=='CLEAN',
                'Interrupted restore cache cleanup failed or removed unrelated files')
    adb('shell','am','force-stop',pkg)
(out/'ANDROID748.json').write_text(json.dumps({'completed':True,'cacheMiBReclaimed':400,'entry':runs,'originalPrivateFilesPreserved':len(saved),'apkSha256':tools['file_sha'](second)},indent=2))
