#!/usr/bin/env python3
"""Keeps the sign-in code out of the device check's captures. Never prints the code (read from $OTP).

  redact.py safe <dump.xml>   exit 0 only if the dump is of the app and shows no code entry (else: take no screenshot)
  redact.py build <src> <dst> copy what may be uploaded from <src> to an empty <dst>, redacted
"""
import json
import os
import re
import shutil
import sys
import xml.etree.ElementTree as ET

APP = 'com.ayoreni.app'
# Every place a one-time code is typed: S02 (sign-in, number change, recovery, re-check) and the family consent codes.
CODE_ID = re.compile(r'^(s02($|-(code|box-\d+))|.*-code-otp($|-))')
CODE_SCREEN = re.compile(
    r'"s02(-(code|box-\d+|verify|verified|wrong|timer|paste|resend|sending|choices|cooldown|locked|expired))?"'
    r'|-code-otp|-code-(lead|confirm|sending)|Enter verification code')
FIELDS = ('text', 'content-desc', 'hintText', 'accessibilityText', 'value')
DIGITS = re.compile(r'^[0-9 ]{1,12}$')


def hide_code(s):
    code = os.environ.get('OTP', '')
    if not code:
        return s
    # Also the code with spaces or dashes between its digits.
    return re.sub(r'[ \-]?'.join(map(re.escape, code)), '[code]', s)


def safe(path):
    try:
        with open(path, encoding='utf-8', errors='replace') as f:
            dump = f.read()
    except OSError:
        return False
    return APP in dump and not CODE_SCREEN.search(dump) and hide_code(dump) == dump


def strip_xml(node, inside=False):
    inside = inside or bool(CODE_ID.match(node.get('resource-id', '').split('/')[-1]))
    for k in FIELDS:
        if k in node.attrib and (inside or DIGITS.match(node.get(k))):
            node.set(k, '[redacted]' if node.get(k) else '')
    for child in node:
        strip_xml(child, inside)


def strip_json(node, inside=False):
    if isinstance(node, list):
        for child in node:
            strip_json(child, inside)
        return
    if not isinstance(node, dict):
        return
    attrs = node.get('attributes', node)
    inside = inside or bool(CODE_ID.match(str(attrs.get('resource-id', '')).split('/')[-1]))
    for k in FIELDS:
        v = attrs.get(k)
        if isinstance(v, str) and v and (inside or DIGITS.match(v)):
            attrs[k] = '[redacted]'
    for child in node.get('children', []):
        strip_json(child, inside)


def strip_dump(text):
    """The dump with the code fields emptied, or None if it shows code entry and cannot be parsed."""
    try:
        if '<hierarchy' in text:
            root = ET.fromstring(text[text.index('<hierarchy'):text.rindex('</hierarchy>') + len('</hierarchy>')])
            strip_xml(root)
            return ET.tostring(root, encoding='unicode')
        if '"children"' in text:
            tree, _ = json.JSONDecoder().raw_decode(text[text.index('{'):])
            strip_json(tree)
            return json.dumps(tree, indent=1)
    except (ValueError, ET.ParseError):
        pass
    return None if CODE_SCREEN.search(text) or CODE_ID.search(text) else text


def build(src, dst):
    shutil.rmtree(dst, ignore_errors=True)
    os.makedirs(dst)
    for folder, _, names in os.walk(src):
        rel = os.path.relpath(folder, src)
        for name in names:
            path = os.path.join(folder, name)
            out = os.path.join(dst, rel, name)
            if os.path.islink(path) or name == 'device-logcat.txt':
                continue
            if name.endswith('.png'):
                # Maestro's own pictures of failed steps are taken without looking at the screen: none is kept.
                if 'screenshots' in rel.split(os.sep) or name.startswith('screenshot') or 's02' in name:
                    continue
                os.makedirs(os.path.dirname(out), exist_ok=True)
                shutil.copyfile(path, out)
            elif name.endswith(('.txt', '.xml')):
                with open(path, encoding='utf-8', errors='replace') as f:
                    text = strip_dump(f.read())
                if text is None:
                    continue
                os.makedirs(os.path.dirname(out), exist_ok=True)
                with open(out, 'w', encoding='utf-8') as f:
                    f.write(hide_code(text))


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == 'safe':
        sys.exit(0 if safe(sys.argv[2]) else 1)
    elif len(sys.argv) == 4 and sys.argv[1] == 'build':
        build(sys.argv[2], sys.argv[3])
    else:
        sys.exit(__doc__)
