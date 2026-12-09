"""Read-only diagnostic inputs; never a release acceptance or transfer contract."""
REPOSITORY = "abdualrhmansaeed12345-wq/Schooll-management"
REPOSITORY_ID = 1489506690
PINS = [
    {"label": "failed735", "artifactId": 16274388819, "runId": 48281324421, "attempt": 1,
     "sourceCommit": "335cfa0223f91467fa4baa6294a8faa2b762776e",
     "branch": "build/725-android-735-logout-20261209",
     "archiveBytes": 24375050,
     "archiveSha256": "3ff4aef491b93a3e7ec88a341af45eb5abc7922cb23342a1e388ed14e712c251",
     "name": "School725-Android-runtime-48281324421"},
    {"label": "passed734", "artifactId": 16269157572, "runId": 48268487488, "attempt": 1,
     "sourceCommit": "688e2bed62401cae87eea6d8e4fe1d240ee65fd9",
     "branch": "build/725-android-734-save-20261209",
     "archiveBytes": 24635569,
     "archiveSha256": "eccbba9e75d95f796b6f0a8d95eaed6a83e9c48c14fc711bdec36aff041554ea",
     "name": "School725-Android-runtime-48268487488"}
]
def need(condition, message):
    if not condition:
        raise ValueError(message)
def checked_transfer_pin(pin):
    need(any(pin == expected for expected in PINS), "Unexpected runtime evidence artifact pin")
    return pin
