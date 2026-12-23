package com.study.planner

import android.app.Activity
import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Build
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.Locale
import kotlin.concurrent.thread
import kotlin.math.PI
import kotlin.math.sin
import kotlin.random.Random

class StudyPlannerNativeModule(private val reactCtx: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactCtx), TextToSpeech.OnInitListener {

    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var pendingSpeakText: String? = null
    private var speechPromise: Promise? = null

    @Volatile
    private var ambientRunning = false
    private var audioTrack: AudioTrack? = null
    @Volatile
    private var currentVolume = 0.5f

    companion object {
        private const val SPEECH_REQ_CODE = 8421
    }

    private val activityListener = object : BaseActivityEventListener() {
        override fun onActivityResult(
            activity: Activity?,
            requestCode: Int,
            resultCode: Int,
            data: Intent?
        ) {
            if (requestCode != SPEECH_REQ_CODE) return
            val p = speechPromise ?: return
            speechPromise = null
            if (resultCode == Activity.RESULT_OK && data != null) {
                val results = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
                val transcript = results?.firstOrNull()?.trim().orEmpty()
                p.resolve(transcript)
            } else {
                p.resolve("")
            }
        }
    }

    init {
        reactCtx.addActivityEventListener(activityListener)
    }

    override fun getName(): String = "StudyPlannerNative"

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            tts?.language = Locale.US
            ttsReady = true
            pendingSpeakText?.let { txt ->
                pendingSpeakText = null
                tts?.speak(txt, TextToSpeech.QUEUE_FLUSH, null, "study_tutor_tts")
            }
        }
    }

    @ReactMethod
    fun speakText(text: String, promise: Promise) {
        try {
            val clean = text.take(1500)
            if (tts == null) {
                pendingSpeakText = clean
                tts = TextToSpeech(reactCtx.applicationContext, this)
            } else if (ttsReady) {
                tts?.speak(clean, TextToSpeech.QUEUE_FLUSH, null, "study_tutor_tts")
            } else {
                pendingSpeakText = clean
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("TTS_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun stopSpeaking(promise: Promise) {
        try {
            pendingSpeakText = null
            tts?.stop()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun startVoiceRecognition(promise: Promise) {
        val activity = currentActivity
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "Active screen unavailable for voice capture")
            return
        }
        speechPromise?.reject("CANCELLED", "New voice recognition started")
        speechPromise = promise
        try {
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(
                    RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                    RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
                )
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault())
                putExtra(RecognizerIntent.EXTRA_PROMPT, "Ask AI Tutor by voice...")
            }
            activity.startActivityForResult(intent, SPEECH_REQ_CODE)
        } catch (e: Exception) {
            speechPromise = null
            promise.reject("SPEECH_UNAVAILABLE", "Speech recognizer not available on this device", e)
        }
    }

    @ReactMethod
    fun startAmbientSound(preset: String, volume: Double, promise: Promise) {
        stopAmbientInternal()
        currentVolume = volume.toFloat().coerceIn(0.05f, 1.0f)
        if (preset == "off") {
            promise.resolve(true)
            return
        }
        ambientRunning = true
        thread(isDaemon = true, name = "AmbientSoundThread") {
            val sampleRate = 22050
            val minBuf = AudioTrack.getMinBufferSize(
                sampleRate,
                AudioFormat.CHANNEL_OUT_MONO,
                AudioFormat.ENCODING_PCM_16BIT
            ).coerceAtLeast(2048)

            val track = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                AudioTrack.Builder()
                    .setAudioAttributes(
                        AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                            .build()
                    )
                    .setAudioFormat(
                        AudioFormat.Builder()
                            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setSampleRate(sampleRate)
                            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                            .build()
                    )
                    .setBufferSizeInBytes(minBuf)
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .build()
            } else {
                @Suppress("DEPRECATION")
                AudioTrack(
                    AudioManager.STREAM_MUSIC,
                    sampleRate,
                    AudioFormat.CHANNEL_OUT_MONO,
                    AudioFormat.ENCODING_PCM_16BIT,
                    minBuf,
                    AudioTrack.MODE_STREAM
                )
            }

            audioTrack = track
            val buf = ShortArray(1024)
            var brownState = 0.0
            var phase = 0.0
            var dropEnvelope = 0.0
            val rand = Random.Default

            try {
                track.play()
                while (ambientRunning) {
                    val vol = currentVolume
                    for (i in buf.indices) {
                        val white = rand.nextDouble() * 2.0 - 1.0
                        val sample = when (preset) {
                            "brown_noise", "quiet_library" -> {
                                brownState = (brownState + 0.025 * white) / 1.025
                                (brownState * 3.2).coerceIn(-0.95, 0.95)
                            }
                            "rain_focus" -> {
                                brownState = (brownState + 0.04 * white) / 1.04
                                if (rand.nextInt(140) == 0) dropEnvelope = 0.28
                                dropEnvelope *= 0.985
                                val drop = white * dropEnvelope
                                (brownState * 2.2 + white * 0.14 + drop).coerceIn(-0.95, 0.95)
                            }
                            "binaural_40hz" -> {
                                phase += 2.0 * PI * 180.0 / sampleRate
                                val carrier = sin(phase)
                                val mod = 0.55 + 0.45 * sin(phase * (40.0 / 180.0))
                                (carrier * mod * 0.28).coerceIn(-0.95, 0.95)
                            }
                            else -> (white * 0.18).coerceIn(-0.95, 0.95)
                        }
                        buf[i] = (sample * vol * 14000.0).toInt().coerceIn(-32767, 32767).toShort()
                    }
                    track.write(buf, 0, buf.size)
                }
            } catch (_: Exception) {
                // Stop safely on thread interrupt / disposal
            } finally {
                try {
                    track.stop()
                    track.release()
                } catch (_: Exception) {
                }
            }
        }
        promise.resolve(true)
    }

    @ReactMethod
    fun setAmbientVolume(volume: Double) {
        currentVolume = volume.toFloat().coerceIn(0.0f, 1.0f)
    }

    @ReactMethod
    fun stopAmbientSound(promise: Promise) {
        stopAmbientInternal()
        promise.resolve(true)
    }

    private fun stopAmbientInternal() {
        ambientRunning = false
        try {
            audioTrack?.pause()
        } catch (_: Exception) {
        }
        audioTrack = null
    }

    @ReactMethod
    fun showStudyReminder(title: String, body: String, promise: Promise) {
        val posted = StudyReminderReceiver.showNotification(
            reactCtx,
            (System.currentTimeMillis() % 100000).toInt(),
            title,
            body
        )
        promise.resolve(posted)
    }

    @ReactMethod
    fun scheduleStudyReminder(
        reminderId: String,
        title: String,
        body: String,
        triggerAtMillis: Double,
        promise: Promise
    ) {
        try {
            val triggerMs = triggerAtMillis.toLong()
            val reqCode = reminderId.hashCode()
            if (triggerMs <= System.currentTimeMillis() + 1000L) {
                val posted = StudyReminderReceiver.showNotification(reactCtx, reqCode, title, body)
                promise.resolve(posted)
                return
            }

            val alarmManager = reactCtx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val intent = Intent(reactCtx, StudyReminderReceiver::class.java).apply {
                putExtra(StudyReminderReceiver.EXTRA_REMINDER_ID, reminderId)
                putExtra(StudyReminderReceiver.EXTRA_TITLE, title)
                putExtra(StudyReminderReceiver.EXTRA_BODY, body)
            }
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
            val pending = PendingIntent.getBroadcast(reactCtx, reqCode, intent, flags)

            val canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarmManager.canScheduleExactAlarms()
            if (canExact && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerMs, pending)
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerMs, pending)
            } else {
                alarmManager.set(AlarmManager.RTC_WAKEUP, triggerMs, pending)
            }
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun cancelStudyReminder(reminderId: String, promise: Promise) {
        try {
            val alarmManager = reactCtx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val intent = Intent(reactCtx, StudyReminderReceiver::class.java)
            val flags = PendingIntent.FLAG_NO_CREATE or
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
            val pending = PendingIntent.getBroadcast(reactCtx, reminderId.hashCode(), intent, flags)
            if (pending != null) {
                alarmManager.cancel(pending)
                pending.cancel()
            }
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun openVideoCallRoom(
        callUrl: String,
        cookieOrigin: String,
        jwtToken: String,
        roomTitle: String,
        promise: Promise
    ) {
        try {
            val activity = currentActivity
            if (activity == null) {
                promise.resolve(false)
                return
            }
            val intent = Intent(activity, VideoCallActivity::class.java).apply {
                putExtra(VideoCallActivity.EXTRA_URL, callUrl)
                putExtra(VideoCallActivity.EXTRA_COOKIE_ORIGIN, cookieOrigin)
                putExtra(VideoCallActivity.EXTRA_JWT, jwtToken)
                putExtra(VideoCallActivity.EXTRA_TITLE, roomTitle)
            }
            activity.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("VIDEO_CALL_ERROR", e.message, e)
        }
    }

    override fun invalidate() {
        stopAmbientInternal()
        tts?.shutdown()
        tts = null
        reactCtx.removeActivityEventListener(activityListener)
        super.invalidate()
    }
}
