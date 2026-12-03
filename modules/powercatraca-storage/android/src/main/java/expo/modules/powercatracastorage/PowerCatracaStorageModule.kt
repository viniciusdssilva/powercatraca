package expo.modules.powercatracastorage

import android.system.Os
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.types.Enumerable
import java.io.File
import java.io.FileOutputStream

class PowerCatracaStorageModule : Module() {
  private enum class Key(val value: String) : Enumerable {
    SCHEDULE("schedule"),
    PREFERRED_EXIT("preferred-exit")
  }

  override fun definition() = ModuleDefinition {
    Name("PowerCatracaStorage")

    Function("read") { key: Key ->
      val file = file(key)
      if (file.exists()) file.readText() else null
    }

    Function("write") { key: Key, value: String ->
      val file = file(key)
      val temporary = File.createTempFile("powercatraca-", ".tmp", file.parentFile)
      try {
        FileOutputStream(temporary).use { stream ->
          stream.write(value.encodeToByteArray())
          stream.fd.sync()
        }
        Os.rename(temporary.path, file.path)
      } finally {
        temporary.delete()
      }
    }
  }

  private fun file(key: Key): File {
    val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
    return File(context.noBackupFilesDir, "powercatraca-${key.value}.json")
  }
}
