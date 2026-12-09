"""734 uses the exact prior732 installer and retains earlier upgrade contracts."""
import copy
import importlib.util
import json
import os
from pathlib import Path
import runpy
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
def load(name,path):
    spec=importlib.util.spec_from_file_location(name,path);module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module);return module
builder=load('builder734',HERE/'build-sync725.py')
gate=load('first_download734',HERE/'first-download725.py')
previous=load('previous734',HERE.parent/'windows725/previous_inputs734.py')

class Release734Contracts(unittest.TestCase):
    def config(self):
        config=json.loads((HERE/'inputs.json').read_text(encoding='utf-8'))
        config.update(versionCode=734,versionName='13.10.542',windowsPreviousRelease=copy.deepcopy(previous.EXPECTED))
        return config

    def test_server_package_has_exact_new_version_without_losing_prior_acceptance(self):
        with tempfile.TemporaryDirectory() as temp:
            path,proof=builder.prepare_packager(Path(temp)/'tools',734,'13.10.542')
            with patch.dict(os.environ,{'SCHOOL_PACKAGE_RELEASE':'734','SCHOOL_RUNTIME_SOURCE_SHA':'a'*40}):
                namespace=runpy.run_path(str(path),run_name='release734_contract')
            self.assertEqual(namespace['RELEASE'],'734');self.assertEqual(namespace['VERSION'],'13.10.542')
            self.assertEqual(namespace['NAME'],'SchoolManagement.SyncApi-734-linux-x64')
            self.assertIn("if RELEASE == '734': prior.append('732')",path.read_text(encoding='utf-8'))
            self.assertFalse(proof['applicationOrServerSourceModified'])
            self.assertEqual(proof['originalPackagerSha256'],builder.sha(builder.SOURCE_ROOT/'tools/update676/package_hosted676.py'))

    def test_windows_predecessor_cannot_be_replaced_by_matching_config_metadata(self):
        config=self.config();proof=previous.resolve(config,'x64')
        self.assertEqual(proof['repository'],'abdualr/Schoolmanagement')
        self.assertEqual(proof['run'],47830093753);self.assertEqual(proof['filename'],'SchoolSetup-732-x64.exe')
        for kind in ('sha256','run','sourceCommit','version','architecture','repository'):
            bad=copy.deepcopy(config)
            if kind=='sha256':bad['windowsPreviousRelease']['x64']['sha256']='0'*64
            elif kind=='run':bad['windowsPreviousRelease']['run']+=1
            elif kind=='sourceCommit':bad['windowsPreviousRelease']['sourceCommit']='0'*40
            elif kind=='version':bad['versionName']='13.10.540'
            elif kind=='repository':bad['repository']='abdualr/Schoolmanagement'
            with self.subTest(kind=kind),self.assertRaises(ValueError):
                previous.resolve(bad,'x86' if kind=='architecture' else 'x64')

    def test_previous_archive_requires_exact_successful_build_and_unexpired_digest(self):
        run={'id':previous.EXPECTED['run'],'head_sha':previous.EXPECTED['sourceCommit'],
             'path':'.github/workflows/windows725-full-installer.yml','status':'completed','conclusion':'success',
             'repository':{'full_name':'abdualr/Schoolmanagement','id':1486948147}}
        artifact={'id':previous.ARTIFACT_ID,'name':'SchoolSetup-732-x64','expired':False,'digest':previous.ARTIFACT_DIGEST,
                  'workflow_run':{'id':previous.EXPECTED['run'],'head_sha':previous.EXPECTED['sourceCommit'],
                                  'repository_id':1486948147,'head_repository_id':1486948147}}
        previous.check_metadata(run,{'total_count':1,'artifacts':[artifact]})
        for key,value in [('expired',True),('id',1),('digest','sha256:'+'0'*64)]:
            with self.subTest(key=key),self.assertRaises(ValueError):
                previous.check_metadata(run,{'total_count':1,'artifacts':[{**artifact,key:value}]})
        with self.assertRaises(ValueError):previous.check_metadata({**run,'conclusion':'failure'},{'total_count':1,'artifacts':[artifact]})

    def test_previous_metadata_cannot_relabel_the_origin_as_the_new_build_repository(self):
        run={'id':previous.EXPECTED['run'],'head_sha':previous.EXPECTED['sourceCommit'],
             'path':'.github/workflows/windows725-full-installer.yml','status':'completed','conclusion':'success',
             'repository':{'full_name':'abdualr/Schoolmanagement','id':1486948147}}
        artifact={'id':previous.ARTIFACT_ID,'name':'SchoolSetup-732-x64','expired':False,'digest':previous.ARTIFACT_DIGEST,
                  'workflow_run':{'id':previous.EXPECTED['run'],'head_sha':previous.EXPECTED['sourceCommit'],
                                  'repository_id':1486948147,'head_repository_id':1486948147}}
        for field,value in [('full_name','abdualrhmansaeed12345-wq/Schooll-management'),('id',1489506690)]:
            bad=copy.deepcopy(run);bad['repository'][field]=value
            with self.subTest(scope='run',field=field),self.assertRaises(ValueError):
                previous.check_metadata(bad,{'total_count':1,'artifacts':[artifact]})
        for field,value in [('repository_id',1489506690),('head_repository_id',1489506690),
                            ('id',previous.EXPECTED['run']+1),('head_sha','0'*40)]:
            bad=copy.deepcopy(artifact);bad['workflow_run'][field]=value
            with self.subTest(scope='artifact',field=field),self.assertRaises(ValueError):
                previous.check_metadata(run,{'total_count':1,'artifacts':[bad]})

    def run_prerequisite_adapter(self,config):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);(root/'school725').mkdir();(root/'windows725').mkdir()
            (root/'school725/inputs.json').write_text(json.dumps(config))
            script=root/'windows725/base_inputs.py'
            shutil.copyfile(HERE.parent/'windows725/base_inputs.py',script)
            output=root/'github-output'
            env={**os.environ,'SCHOOL_ARCH':'x64','GITHUB_OUTPUT':str(output)}
            result=subprocess.run([sys.executable,str(script)],env=env,capture_output=True,text=True)
            return result,output.read_text() if output.exists() else ''

    def test_prerequisite_transfer_stays_bound_to_its_original_repository(self):
        config=self.config()
        result,output=self.run_prerequisite_adapter(config)
        self.assertEqual(result.returncode,0,result.stderr)
        proof=json.loads(result.stdout)
        self.assertEqual(proof['repository'],'abdualr/Schoolmanagement')
        self.assertEqual(proof['transferRun'],47816665954)
        self.assertIn('repository=abdualr/Schoolmanagement\n',output)
        self.assertEqual(config['windowsBase']['sourceRepository'],'abdu7341311-byte/School-management')
        self.assertEqual(config['windowsBase']['sourceRun'],47447804862)
        for kind in ('repository','transferRun'):
            bad=copy.deepcopy(config)
            if kind=='repository':bad['repository']='abdualr/Schoolmanagement'
            else:bad['windowsBase']['transferRun']+=1
            with self.subTest(kind=kind):
                result,_=self.run_prerequisite_adapter(bad)
                self.assertNotEqual(result.returncode,0)

if __name__=='__main__':unittest.main()
