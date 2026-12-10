# Generates DeviceUITests.xcodeproj (UI-test bundle only; drives the already installed app by bundle id).
require "xcodeproj"
require "fileutils"
team = ENV.fetch("DEV_TEAM_ID")
root = File.expand_path(__dir__)
path = File.join(root, "DeviceUITests.xcodeproj")
FileUtils.rm_rf(path)
project = Xcodeproj::Project.new(path)
target = project.new_target(:ui_test_bundle, "DeviceUITests", :ios, "16.0")
group = project.main_group.new_group("Tests", "Tests")
Dir[File.join(root, "Tests", "*.swift")].sort.each { |f| target.add_file_references([group.new_file(File.basename(f))]) }
target.build_configurations.each do |c|
  s = c.build_settings
  s["PRODUCT_BUNDLE_IDENTIFIER"] = "dev.local.patternly.deviceuitests"
  s["DEVELOPMENT_TEAM"] = team
  s["CODE_SIGN_STYLE"] = "Automatic"
  s["SWIFT_VERSION"] = "5.0"
  s["GENERATE_INFOPLIST_FILE"] = "YES"
  s["TARGETED_DEVICE_FAMILY"] = "1"
  s["IPHONEOS_DEPLOYMENT_TARGET"] = "16.0"
end
project.recreate_user_schemes
scheme = Xcodeproj::XCScheme.new
scheme.add_test_target(target)
scheme.save_as(path, "DeviceUITests", true)
project.save
