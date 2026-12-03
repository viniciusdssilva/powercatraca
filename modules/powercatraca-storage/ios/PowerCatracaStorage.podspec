Pod::Spec.new do |s|
  s.name = 'PowerCatracaStorage'
  s.version = '1.0.0'
  s.summary = 'Private local preferences for PowerCatraca'
  s.homepage = 'https://github.com/viniciusdssilva/powercatraca'
  s.license = 'MIT'
  s.author = 'PowerCatraca'
  s.source = { :git => 'https://github.com/viniciusdssilva/powercatraca.git' }
  s.platform = :ios, '16.4'
  s.swift_version = '5.9'
  s.static_framework = true
  s.source_files = '**/*.swift'
  s.dependency 'ExpoModulesCore'
end
