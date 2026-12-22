// The app's TLS stance, written down (docs: decision-no-certificate-pinning, 22 Dec 2026): no cleartext HTTP and only
// the system certificate authorities, never ones the person or a device profile added. No certificate pinning.
// The platform defaults already say this for our target SDK; the explicit file keeps it true whatever a library or a
// template puts in the manifest (the file wins over android:usesCleartextTraffic from API 24, our minimum).
// Debug builds alone may use cleartext, so Metro and a local API still load; they trust system CAs only too.
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const CONFIG_NAME = 'ayoreni_network_security_config';
/** Source sets that are never shipped. Their copy of the file replaces the main one in that build only. */
const DEBUG_SOURCE_SETS = ['debug', 'debugOptimized'];

function networkSecurityXml({ cleartext = false } = {}) {
  return `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="${cleartext}">
    <trust-anchors>
      <certificates src="system" />
    </trust-anchors>
  </base-config>
</network-security-config>
`;
}

function applyToManifest(manifest) {
  manifest.manifest.application[0].$['android:networkSecurityConfig'] = `@xml/${CONFIG_NAME}`;
  return manifest;
}

function writeConfigFiles(platformProjectRoot) {
  const write = (sourceSet, xml) => {
    const dir = path.join(platformProjectRoot, 'app/src', sourceSet, 'res/xml');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${CONFIG_NAME}.xml`), xml);
  };
  write('main', networkSecurityXml());
  for (const sourceSet of DEBUG_SOURCE_SETS) write(sourceSet, networkSecurityXml({ cleartext: true }));
}

module.exports = function withNetworkSecurity(config) {
  config = withAndroidManifest(config, (c) => {
    applyToManifest(c.modResults);
    return c;
  });
  return withDangerousMod(config, [
    'android',
    async (c) => {
      writeConfigFiles(c.modRequest.platformProjectRoot);
      return c;
    },
  ]);
};
Object.assign(module.exports, { CONFIG_NAME, networkSecurityXml, applyToManifest, writeConfigFiles });
