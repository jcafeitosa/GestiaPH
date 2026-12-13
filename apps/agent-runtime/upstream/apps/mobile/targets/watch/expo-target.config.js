module.exports = () => ({
  type: "watch",
  name: "GestiaPHWatch",
  displayName: "GestiaPH",
  bundleIdentifier: ".watchkitapp",
  deploymentTarget: "10.0",
  icon: "../../assets/icons/app-icon.png",
  frameworks: ["WatchConnectivity", "WidgetKit", "AVFoundation"],
  entitlements: {
    "com.apple.security.application-groups": ["group.run.gestiaph.mobile"],
    "keychain-access-groups": ["$(AppIdentifierPrefix)run.gestiaph.mobile.watch"],
  },
  colors: {
    $accent: "#FFFFFF",
  },
});
