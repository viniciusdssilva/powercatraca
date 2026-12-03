import ExpoModulesCore
import Foundation

public final class PowerCatracaStorageModule: Module {
  private enum Key: String, Enumerable {
    case schedule
    case preferredExit = "preferred-exit"
  }

  public func definition() -> ModuleDefinition {
    Name("PowerCatracaStorage")

    Function("read") { (key: Key) -> String? in
      let file = try self.file(for: key)
      guard FileManager.default.fileExists(atPath: file.path) else { return nil }
      return try String(contentsOf: file, encoding: .utf8)
    }

    Function("write") { (key: Key, value: String) in
      var file = try self.file(for: key)
      try Data(value.utf8).write(to: file, options: .atomic)
      try self.excludeFromBackup(&file)
    }
  }

  private func file(for key: Key) throws -> URL {
    let manager = FileManager.default
    let support = try manager.url(
      for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true
    )
    var directory = support.appendingPathComponent("PowerCatraca", isDirectory: true)
    try manager.createDirectory(at: directory, withIntermediateDirectories: true)
    try excludeFromBackup(&directory)
    return directory.appendingPathComponent("\(key.rawValue).json")
  }

  private func excludeFromBackup(_ url: inout URL) throws {
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try url.setResourceValues(values)
  }
}
