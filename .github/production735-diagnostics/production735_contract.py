"""Read-only fixed production diagnostic archives; never release acceptance."""
REPOSITORY = "abdualrhmansaeed12345-wq/Schooll-management"
REPOSITORY_ID = 1489506690
PINS = [
    {"label":"failed735-host","artifactId":16281600149,"runId":48289280674,"attempt":1,
     "sourceCommit":"335cfa0223f91467fa4baa6294a8faa2b762776e","branch":"build/725-android-735-verify-20261209",
     "archiveBytes":125917,"archiveSha256":"bd333079d4cf288936419597c4fb11fa03ab5d5a437e3ac3c7312bb546898c27",
     "name":"School-735-production-host-capture-48289280674"},
    {"label":"failed735-main","artifactId":16279534860,"runId":48289280674,"attempt":1,
     "sourceCommit":"335cfa0223f91467fa4baa6294a8faa2b762776e","branch":"build/725-android-735-verify-20261209",
     "archiveBytes":28637030,"archiveSha256":"8566e426c4c53f60692539206007be113602b1a08f4306b6b8f9e8fcba495f81",
     "name":"School-735-production-first-download-48289280674"}
]
def need(condition, message):
    if not condition:
        raise ValueError(message)
def checked_transfer_pin(pin):
    need(any(pin == expected for expected in PINS), "Unexpected production evidence artifact pin")
    return pin
