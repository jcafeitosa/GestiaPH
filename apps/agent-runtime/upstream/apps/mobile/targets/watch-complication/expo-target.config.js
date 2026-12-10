module.exports = () => ({
  type: "watch-widget",
  name: "GestiaPHWatchComplication",
  displayName: "GestiaPH",
  bundleIdentifier: ".watchkitapp.widgets",
  deploymentTarget: "10.0",
  entitlements: {
    "com.apple.security.application-groups": ["group.run.gestiaph.mobile"],
    "keychain-access-groups": ["$(AppIdentifierPrefix)run.gestiaph.mobile.watch"],
    "aps-environment": "development",
  },
  colors: {
    $accent: "#007CF7",
    $widgetBackground: "#000000",
  },
});
