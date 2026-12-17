package com.tawkeer.ledcontroller

import android.content.Intent
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

class MicServiceModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private val scheduler = Executors.newSingleThreadScheduledExecutor()

  override fun getName(): String = "MicService"

  @ReactMethod
  fun start(promise: Promise) {
    try {
      val intent = Intent(reactContext, MicForegroundService::class.java)
      ContextCompat.startForegroundService(reactContext, intent)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("MIC_SERVICE_START_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun stop(promise: Promise) {
    try {
      val intent = Intent(reactContext, MicForegroundService::class.java)
      reactContext.stopService(intent)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("MIC_SERVICE_STOP_ERROR", e.message, e)
    }
  }

  /** Delay on a native scheduler so BLE pacing never freezes when React Native pauses JS timers in the background. */
  @ReactMethod
  fun delay(ms: Int, promise: Promise) {
    val waitMs = ms.coerceAtLeast(1).toLong()
    scheduler.schedule({ promise.resolve(null) }, waitMs, TimeUnit.MILLISECONDS)
  }

  override fun invalidate() {
    scheduler.shutdownNow()
    super.invalidate()
  }
}
