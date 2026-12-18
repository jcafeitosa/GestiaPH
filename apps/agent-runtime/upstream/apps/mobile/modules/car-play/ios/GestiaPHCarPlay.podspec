Pod::Spec.new do |s|
  s.name           = 'GestiaPHCarPlay'
  s.version        = '1.0.0'
  s.summary        = 'The GestiaPH CarPlay app and its link to JavaScript'
  s.description    = 'Shows the agents, channels and workflows on the CarPlay screen and gives the requests of the car to JavaScript.'
  s.license        = 'PolyForm-Noncommercial-1.0.0'
  s.author         = 'GestiaPH'
  s.homepage       = 'https://gestiaph.run'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'CarPlay', 'AVFoundation'

  s.source_files = "**/*.swift"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
