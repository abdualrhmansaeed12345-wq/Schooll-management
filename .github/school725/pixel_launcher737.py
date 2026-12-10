"""Dismiss one exact, observed OS launcher ANR in the fresh737 CI fixture.

This does not modify the application payload, write school data or establish
acceptance. The caller's original deadline, UI reads and login assertions remain
authoritative.
"""
from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path
import re
import xml.etree.ElementTree as ET

PACKAGE = 'com.alhumairi.schoolmanagement'
TITLE = "Pixel Launcher isn't responding"
SCREEN = (1080, 1920)
FLAG = '_pixel_launcher_dismissed737'


def _bounds(node):
    match = re.fullmatch(r'\[(\d+),(\d+)\]\[(\d+),(\d+)\]', node.get('bounds', ''))
    if not match:
        return None
    left, top, right, bottom = map(int, match.groups())
    return (left, top, right, bottom) if 0 <= left < right <= SCREEN[0] and 0 <= top < bottom <= SCREEN[1] else None


def pixel_launcher_close737(raw, nodes):
    """Return the live Close app node only for the entire observed OS modal."""
    try:
        root = ET.fromstring(raw)
    except (ET.ParseError, TypeError, ValueError):
        return None
    if root.tag != 'hierarchy' or root.get('rotation') != '0' or len(root) != 1:
        return None
    modal = root[0]
    parsed = list(root.iter('node'))
    if (modal.tag != 'node' or modal.get('class') != 'android.widget.FrameLayout'
            or len(modal) != 3 or len(parsed) != 4 or len(nodes) != 4
            or modal.get('text', '') != '' or modal.get('content-desc', '') != ''
            or modal.get('resource-id', '') != '' or modal.get('clickable') != 'false'
            or any(node.get('package') != 'android' or node.get('enabled') != 'true' for node in parsed)
            or [node.attrib for node in nodes] != [node.attrib for node in parsed]):
        return None
    outer = _bounds(modal)
    if outer is None:
        return None
    expected = [
        ('android.widget.TextView', 'android:id/alertTitle', TITLE, 'false'),
        ('android.widget.Button', 'android:id/aerr_close', 'Close app', 'true'),
        ('android.widget.Button', 'android:id/aerr_wait', 'Wait', 'true'),
    ]
    boxes = []
    for node, (kind, resource, title, clickable) in zip(modal, expected):
        box = _bounds(node)
        if (node.tag != 'node' or len(node) != 0 or node.get('class') != kind
                or node.get('resource-id') != resource or node.get('text') != title
                or node.get('content-desc', '') != '' or node.get('clickable') != clickable
                or box is None or not (outer[0] <= box[0] < box[2] <= outer[2]
                                      and outer[1] <= box[1] < box[3] <= outer[3])):
            return None
        boxes.append(box)
    if any(upper[3] > lower[1] for upper, lower in zip(boxes, boxes[1:])):
        return None
    return nodes[2]


def close_pixel_launcher737(namespace, nodes, text, *, expected, deadline, release):
    if (type(release) is not int or release != 737 or namespace.get('APP') != PACKAGE
            or namespace.get('STAGE') != 'fresh-apk-login' or expected != 'اسم المستخدم'):
        return nodes, text
    close = pixel_launcher_close737(namespace.get('LAST_UI'), nodes)
    if close is None:
        return nodes, text
    if namespace.get(FLAG) is True:
        raise RuntimeError('The Pixel Launcher ANR repeated after the single permitted close.')
    clock = namespace['time']
    if type(deadline) not in (int, float) or not math.isfinite(deadline) or clock.monotonic() >= deadline:
        raise RuntimeError('The original fresh-login deadline expired before launcher recovery.')
    proof = {'format': 1, 'versionCode': 737, 'stage': 'fresh-apk-login',
             'observedSystemPackage': 'android', 'observedTitle': TITLE,
             'observedCloseResource': 'android:id/aerr_close', 'observedCloseBounds': list(_bounds(close)),
             'applicationPayloadModified': False, 'schoolDataWrittenByHelper': False,
             'originalDeadlineRetained': True,
             'originalAcceptanceAssertionsPreserved': True, 'acceptedRelease': False,
             'dismissalCount': 0, 'freshUiReadCompleted': False,
             'helperSha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}
    destination = Path(namespace['PROOF']) / 'PIXEL_LAUNCHER737.json'
    def record():
        destination.write_text(json.dumps(proof, indent=2) + '\n', encoding='utf-8')
    with namespace['ADB'].within_deadline(deadline):
        namespace['safety']()
        if clock.monotonic() >= deadline:
            raise RuntimeError('The original fresh-login deadline expired before the observed launcher close.')
        # Consume before the real tap, including a failed tap or lost response.
        namespace[FLAG] = True
        proof['dismissalCount'] = 1
        proof['action'] = 'closing-observed-system-dialog'
        record()
        try:
            namespace['tap'](close)
            if clock.monotonic() >= deadline:
                raise RuntimeError('The original fresh-login deadline expired after launcher recovery.')
            fresh_nodes, fresh_text = namespace['dump']()
            if clock.monotonic() >= deadline:
                raise RuntimeError('The original fresh-login deadline expired during the fresh UI read.')
            proof['freshUiReadCompleted'] = True
            if pixel_launcher_close737(namespace.get('LAST_UI'), fresh_nodes) is not None:
                raise RuntimeError('The Pixel Launcher ANR remained after the single permitted close.')
            proof['action'] = 'observed-system-dialog-closed'
            return fresh_nodes, fresh_text
        except Exception as error:
            proof['failureType'] = type(error).__name__
            raise
        finally:
            record()
