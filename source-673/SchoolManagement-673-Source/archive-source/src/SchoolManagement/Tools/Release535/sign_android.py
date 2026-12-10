#!/usr/bin/env python3
"""Sign final packages with the existing original key; verify every delivered byte."""
import argparse,hashlib,json,re,shutil,subprocess,sys,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'Tools/Release512'))
import android512,windows512
CERT='99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc'
def sha(path):
 with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def main():
 p=argparse.ArgumentParser();
 for name in ['build','output','evidence','sdk','java','bundletool','keystore','password-file','alias-file','reference518']:p.add_argument('--'+name,type=Path,required=True)
 a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True);a.evidence.mkdir(parents=True,exist_ok=True)
 java=a.java/'bin/java';alias=a.alias_file.read_text().strip();password='file:'+str(a.password_file.resolve());tools=a.sdk/'build-tools/36.0.0'
 def run(cmd,label):
  r=subprocess.run(list(map(str,cmd)),capture_output=True,text=True);(a.evidence/(label+'.log')).write_text(r.stdout+r.stderr)
  if r.returncode:raise RuntimeError(label+' failed')
  return r.stdout+r.stderr
 ref=json.loads(a.reference518.read_text());assert ref.get('certificateSha256')==CERT
 cert=run([a.java/'bin/keytool','-exportcert','-keystore',a.keystore,'-storetype','PKCS12','-storepass:file',a.password_file,'-alias',alias,'-rfc'],'original-key-certificate')
 import base64
 der=base64.b64decode(''.join(cert.split('-----BEGIN CERTIFICATE-----')[1].split('-----END CERTIFICATE-----')[0].split()));assert hashlib.sha256(der).hexdigest()==CERT
 apk=a.output/'SchoolManagement-13.10.343-535.apk';aab=a.output/'SchoolManagement-13.10.343-535.aab';unsigned_apk=a.build/'apk/com.alhumairi.schoolmanagement.apk';unsigned_aab=a.build/'aab/com.alhumairi.schoolmanagement.aab'
 aligned=a.evidence/'aligned-unsigned535.apk';run([tools/'zipalign','-P','16','-f','4',unsigned_apk,aligned],'align-apk')
 run([tools/'apksigner','sign','--ks',a.keystore,'--ks-type','PKCS12','--ks-key-alias',alias,'--ks-pass',password,'--out',apk,aligned],'sign-apk')
 verified=run([tools/'apksigner','verify','--verbose','--print-certs',apk],'verify-apk');assert re.search(r'SHA-256 digest: '+CERT,verified);assert 'Verified using v2 scheme (APK Signature Scheme v2): true' in verified and 'Verified using v3 scheme (APK Signature Scheme v3): true' in verified
 run([tools/'zipalign','-c','-P','16','-v','4',apk],'verify-alignment')
 shutil.copyfile(unsigned_aab,aab);run([a.java/'bin/jarsigner','-keystore',a.keystore,'-storetype','PKCS12','-storepass:file',a.password_file,'-sigalg','SHA256withRSA','-digestalg','SHA-256',aab,alias],'sign-aab')
 verified_jar=json.loads(run([java,Path(__file__).with_name('JarVerifier535.java'),aab,CERT],'verify-all-aab-entries'));assert verified_jar['ok']
 run([java,'-jar',a.bundletool,'validate','--bundle='+str(aab)],'validate-aab')
 manifest=run([java,'-jar',a.bundletool,'dump','manifest','--bundle='+str(aab),'--module=base'],'aab-manifest');assert 'package="com.alhumairi.schoolmanagement"' in manifest and 'versionCode="535"' in manifest and 'versionName="13.10.343"' in manifest
 import xml.etree.ElementTree as ET
 doc=ET.fromstring(manifest);ns='{http://schemas.android.com/apk/res/android}'
 features={el.attrib.get(ns+'name'):el.attrib.get(ns+'required','true') for el in doc.findall('uses-feature')}
 assert features.get('android.hardware.wifi')=='false' and features.get('android.hardware.camera')=='false'
 badging=run([tools/'aapt2','dump','badging',apk],'apk-final-device-features')
 for feature in ('android.hardware.wifi','android.hardware.camera'):
  assert "uses-feature-not-required: name='"+feature+"'" in badging
  assert "uses-feature: name='"+feature+"'" not in badging
 assets,_,_=windows512.raw_assets(ROOT);packages=[]
 for path,unsigned,prefix,libprefix in [(apk,unsigned_apk,'assets/','lib/'),(aab,unsigned_aab,'base/assets/','base/lib/')]:
  with zipfile.ZipFile(path) as z,zipfile.ZipFile(unsigned) as u:
   assert z.testzip() is None;compiled=android512.archive_files(z);original=android512.archive_files(u);assert compiled==original
   assert {n[len(prefix):]:v for n,v in compiled.items() if n.startswith(prefix)}==assets
   packages.append({'name':path.name,'bytes':path.stat().st_size,'sha256':sha(path),'compiledPayloadUnchangedBySigning':True,'rawAssetsMatchFinalSource':len(assets),**android512.native(z,libprefix)})
 report={'ok':True,'release':535,'version':'13.10.343','applicationId':'com.alhumairi.schoolmanagement','certificateSha256':CERT,'certificateMatchesOriginalAnd518':True,'reference518':ref,'releaseSigningKeyCreated':False,'privateKeyKeptLocal':True,'apkV2AndV3Verified':True,'apkAlignment16KiBVerified':True,'aabEveryPayloadEntryVerified':verified_jar,'aabManifestAndBundleValidated':True,'mergedWifiFeatureOptional':True,'mergedCameraFeatureOptional':True,'mergedManifestFeatures':features,'packages':packages,'nativeInstallVerified':False,'nativeLaunchVerified':False,'physicalPhoneTested':False}
 (a.output/'SchoolManagement-535-Signature-Verification.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps({'ok':True,'release':535,'certificateMatches518':True,'packages':len(packages)}))
if __name__=='__main__':main()
