package run.gestiaph.mobile.wear

import android.app.Application
import run.gestiaph.mobile.wear.core.WatchAvatarFiles
import run.gestiaph.mobile.wear.core.WatchKeychain
import run.gestiaph.mobile.wear.core.WearHaptics
import run.gestiaph.mobile.wear.data.WearPreferences
import run.gestiaph.mobile.wear.surface.WearSurfaces

class WearApplication : Application() {
  override fun onCreate() {
    super.onCreate()
    WearPreferences.install(this)
    WatchKeychain.install(this)
    WatchAvatarFiles.install(this)
    WearHaptics.install(this)
    WearSurfaces.install(this)
  }
}
