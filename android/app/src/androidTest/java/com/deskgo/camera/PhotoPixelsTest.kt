/**
 * 使用 Android 实际 JPEG 编解码器和 EXIF 实现检查计数输入，无需拍摄或读取用户照片。
 */
package com.deskgo.camera

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.media.ExifInterface
import android.util.Base64
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith

/**
 * 四象限颜色各异，可区分翻转方向、行列错位以及红蓝通道互换。
 */
@RunWith(AndroidJUnit4::class)
class PhotoPixelsTest {
    /**
     * 每次测试仅拥有一个临时样本，断言失败也立即删除。
     */
    private fun withSample(test: (File) -> Unit) {
        val cache = InstrumentationRegistry.getInstrumentation().targetContext.cacheDir
        val sample = File.createTempFile("sample-", ".jpg", cache)
        try {
            test(sample)
        } finally {
            sample.delete()
        }
    }

    /**
     * 三倍于目标边长的 JPEG 会同时经过原生采样和精确缩放。
     */
    private fun writeQuadrants(file: File) {
        val bitmap = Bitmap.createBitmap(1920, 960, Bitmap.Config.ARGB_8888)
        try {
            val canvas = Canvas(bitmap)
            val paint = Paint()
            listOf(Color.RED, Color.GREEN, Color.BLUE, Color.WHITE).forEachIndexed { index, value ->
                val left = (index % 2) * 960f
                val top = (index / 2) * 480f
                paint.color = value
                canvas.drawRect(left, top, left + 960f, top + 480f, paint)
            }
            file.outputStream().use { check(bitmap.compress(Bitmap.CompressFormat.JPEG, 100, it)) }
        } finally {
            bitmap.recycle()
        }
    }

    /**
     * 从每个象限中心读取一组 RGB，按阈值区分颜色，容忍 JPEG 量化误差。
     */
    private fun quadrants(rgb: ByteArray, width: Int, height: Int) = buildString {
        for (y in listOf(height / 4, 3 * height / 4)) {
            for (x in listOf(width / 4, 3 * width / 4)) {
                val start = 3 * (y * width + x)
                val channels = (0..2).filter { (rgb[start + it].toInt() and 255) > 128 }
                append(
                    when (channels) {
                        listOf(0) -> 'R'
                        listOf(1) -> 'G'
                        listOf(2) -> 'B'
                        listOf(0, 1, 2) -> 'W'
                        else -> '?'
                    }
                )
            }
        }
    }

    /**
     * 依次写入标准的八种 EXIF 方向，核对输出尺寸、通道数与视觉方位。
     */
    @Test
    fun normalizesAllOrientations() = withSample { sample ->
        writeQuadrants(sample)
        val expected = listOf("RGBW", "GRWB", "WBGR", "BWRG", "RBGW", "BRWG", "WGBR", "GWRB")
        expected.forEachIndexed { index, colors ->
            val orientation = index + 1
            ExifInterface(sample.path).apply {
                setAttribute(ExifInterface.TAG_ORIENTATION, orientation.toString())
                saveAttributes()
            }
            val pixels = readPhotoPixels(sample)
            val width = pixels.getInt("width")
            val height = pixels.getInt("height")
            val rgb = Base64.decode(checkNotNull(pixels.getString("rgb")), Base64.NO_WRAP)
            assertEquals(if (orientation < 5) 640 else 320, width)
            assertEquals(if (orientation < 5) 320 else 640, height)
            assertEquals(width * height * 3, rgb.size)
            assertEquals("EXIF $orientation", colors, quadrants(rgb, width, height))
        }
    }

    /**
     * 不可解码的文件不能以空图参与计数。
     */
    @Test(expected = IllegalArgumentException::class)
    fun rejectsBrokenPhotos() = withSample { sample ->
        sample.writeText("broken")
        readPhotoPixels(sample)
    }
}
