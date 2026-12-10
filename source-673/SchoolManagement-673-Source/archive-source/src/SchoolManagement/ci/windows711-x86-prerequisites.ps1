[CmdletBinding()]
param([Parameter(Mandatory)][string]$ProjectRoot)
$ErrorActionPreference='Stop'
$root=(Resolve-Path -LiteralPath $ProjectRoot).Path
$cache=Join-Path $root 'artifacts/Downloads435'
$licenses=Join-Path $root 'artifacts/SchoolSetup'
$pg=Join-Path $root 'Dependencies/PostgreSQL'
if(Test-Path -LiteralPath $pg){throw 'PostgreSQL output already exists. Use a clean build tree.'}
New-Item -Type Directory -Force $cache,$licenses | Out-Null
# Digests are from postgresql.org, the Node release SHASUMS and Microsoft's winget-pkgs manifests.
$files=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'windows711-x86-prerequisites.json') -Raw | ConvertFrom-Json
foreach($file in $files){
 $dest=Join-Path $cache $file.Name
 Invoke-WebRequest $file.Url -OutFile $dest -MaximumRetryCount 3
 if((Get-FileHash $dest -Algorithm SHA256).Hash -ne $file.Hash){throw "Digest mismatch: $dest"}
 if($file.Signer){
  $sig=Get-AuthenticodeSignature -LiteralPath $dest
  if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch $file.Signer){throw "Unexpected signer: $dest"}
 }
}
$build=Join-Path $root 'artifacts/Windows711'
$nodeArea=Join-Path $build 'Node'
New-Item -Type Directory -Force $build | Out-Null
Expand-Archive -LiteralPath (Join-Path $cache $files[1].Name) -DestinationPath $nodeArea
$node=Join-Path $nodeArea 'node-v22.23.5-win-x86'
$nodeInfo=& (Join-Path $node 'node.exe') -p "process.arch+' '+process.version"
if($LASTEXITCODE -or $nodeInfo -ne 'ia32 v22.23.5'){throw 'Node x86 did not start.'}
Copy-Item (Join-Path $node 'LICENSE') (Join-Path $licenses 'NODE-LICENSE.txt')

# PostgreSQL's Windows binary distribution is x64. Compile the same 18.6 server
# with an x86 MSVC environment. Keep the existing SQL, authentication and local cluster layout.
if($env:VSCMD_ARG_TGT_ARCH -ne 'x86'){throw 'Use an x86 Visual Studio Developer shell.'}
$vcpkg=$env:VCPKG_INSTALLATION_ROOT
if(!$vcpkg){throw 'VCPKG_INSTALLATION_ROOT is required.'}
$ports=Join-Path $build 'ports'
$options=@('--classic',"--x-install-root=$ports",'--triplet','x86-windows')
if($env:SCHOOL_RELEASE_TRIPLETS){$options+="--overlay-triplets=$env:SCHOOL_RELEASE_TRIPLETS"}
& (Join-Path $vcpkg 'vcpkg.exe') install @options icu openssl zlib lz4 zstd
if($LASTEXITCODE){throw 'x86 PostgreSQL dependency build failed.'}
$triplet=Join-Path $ports 'x86-windows'
$env:PKG_CONFIG_LIBDIR=(Join-Path $triplet 'lib/pkgconfig')+';'+(Join-Path $triplet 'share/pkgconfig')
$env:PKG_CONFIG_PATH=$env:PKG_CONFIG_LIBDIR
$env:INCLUDE=(Join-Path $triplet 'include')+';'+$env:INCLUDE
$env:LIB=(Join-Path $triplet 'lib')+';'+$env:LIB
$env:PATH=(Join-Path $triplet 'bin')+';'+$env:PATH
$env:CC='cl';$env:CXX='cl'
$src=Join-Path $build 'postgresql-18.6'
& tar -xf (Join-Path $cache $files[0].Name) -C $build
if($LASTEXITCODE){throw 'PostgreSQL source extraction failed.'}
$pgBuild=Join-Path $build 'pg-build'
& meson setup $pgBuild $src "--prefix=$pg" --buildtype=release -Dauto_features=disabled -Dicu=enabled -Dssl=openssl -Dzlib=enabled -Dlz4=enabled -Dzstd=enabled
if($LASTEXITCODE){throw 'PostgreSQL x86 configuration failed.'}
& meson compile -C $pgBuild
if($LASTEXITCODE){throw 'PostgreSQL x86 compilation failed.'}
& meson install -C $pgBuild --no-rebuild
if($LASTEXITCODE){throw 'PostgreSQL x86 staging failed.'}
Copy-Item (Join-Path $src 'COPYRIGHT') (Join-Path $licenses 'POSTGRESQL-COPYRIGHT.txt')
Get-ChildItem (Join-Path $triplet 'bin') -Filter '*.dll' | Copy-Item -Destination (Join-Path $pg 'bin')
$thirdParty=New-Item -Type Directory (Join-Path $pg 'THIRD-PARTY-LICENSES')
foreach($copyright in Get-ChildItem (Join-Path $triplet 'share') -Filter copyright -File -Recurse){
 Copy-Item -LiteralPath $copyright.FullName -Destination (Join-Path $thirdParty.FullName ($copyright.Directory.Name+'.txt'))
}
# Ship runtime files. Development headers, symbols and static import libraries belong on the builder.
foreach($directory in @('include','doc','man')){
 $dir=Join-Path $pg $directory
 if(Test-Path -LiteralPath $dir){Remove-Item -LiteralPath $dir -Recurse -Force}
}
Get-ChildItem $pg -Recurse -File | Where-Object Extension -in @('.pdb','.exp','.lib') | Remove-Item
$pgVersion=& (Join-Path $pg 'bin/postgres.exe') --version
if($LASTEXITCODE -or $pgVersion -notmatch 'PostgreSQL\) 18\.6\b'){throw 'The bundled 32-bit PostgreSQL server did not start.'}
