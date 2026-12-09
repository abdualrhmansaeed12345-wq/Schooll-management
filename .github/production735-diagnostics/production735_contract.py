"""Read-only fixed production diagnostic archives; never release acceptance."""
REPOSITORY = "abdualrhmansaeed12345-wq/Schooll-management"
REPOSITORY_ID = 1489506690
PINS = [
    {"label":"failed735-host","artifactId":16275088000,"runId":48281324421,"attempt":1,
     "sourceCommit":"335cfa0223f91467fa4baa6294a8faa2b762776e","branch":"build/725-android-735-logout-20261209",
     "archiveBytes":125671,"archiveSha256":"ea8bcfe019fbd98ab215b74019632a18f545ab1886eee63ad4859debfffea8f1",
     "name":"School-735-production-host-capture-48281324421"},
    {"label":"failed735-main","artifactId":16274663504,"runId":48281324421,"attempt":1,
     "sourceCommit":"335cfa0223f91467fa4baa6294a8faa2b762776e","branch":"build/725-android-735-logout-20261209",
     "archiveBytes":30250356,"archiveSha256":"c8f4696a84d403fd2876c31871674ad1c8eb222b1a2e301a7b95e484d3edb85d",
     "name":"School-735-production-first-download-48281324421"}
]
def need(condition, message):
    if not condition:
        raise ValueError(message)
def checked_transfer_pin(pin):
    need(any(pin == expected for expected in PINS), "Unexpected production evidence artifact pin")
    return pin
