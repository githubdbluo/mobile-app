package cn.toside.music.mobile.utils;

import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;

import com.facebook.common.executors.CallerThreadExecutor;
import com.facebook.common.references.CloseableReference;
import com.facebook.datasource.DataSource;
import com.facebook.drawee.backends.pipeline.Fresco;
import com.facebook.imagepipeline.common.ResizeOptions;
import com.facebook.imagepipeline.datasource.BaseBitmapDataSubscriber;
import com.facebook.imagepipeline.image.CloseableImage;
import com.facebook.imagepipeline.request.ImageRequestBuilder;
import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.modules.fresco.ReactNetworkImageRequest;

import java.util.Locale;

final class CoverColors {
  private static final int GRID = 48;
  private static final int BAND = 10;

  static void read(String url, String userAgent, Promise promise) {
    WritableMap headers = Arguments.createMap();
    headers.putString("User-Agent", userAgent);
    ImageRequestBuilder builder = ImageRequestBuilder.newBuilderWithSource(Uri.parse(url))
        .setResizeOptions(new ResizeOptions(96, 96));
    Fresco.getImagePipeline().fetchDecodedImage(
        ReactNetworkImageRequest.fromBuilderWithHeaders(builder, headers), null
    ).subscribe(new BaseBitmapDataSubscriber() {
      @Override
      protected void onNewResultImpl(Bitmap bitmap) {
        if (bitmap == null) {
          promise.resolve(null);
          return;
        }
        try {
          WritableArray colors = Arguments.createArray();
          colors.pushString(sample(bitmap, 0));
          colors.pushString(sample(bitmap, GRID - BAND));
          promise.resolve(colors);
        } catch (RuntimeException error) {
          promise.reject("CoverColors", error);
        }
      }

      @Override
      protected void onFailureImpl(DataSource<CloseableReference<CloseableImage>> source) {
        promise.resolve(null);
      }
    }, CallerThreadExecutor.getInstance());
  }

  private static String sample(Bitmap bitmap, int start) {
    // Quantize 48 x 10 edge samples, then blend the largest color cluster
    // with the whole edge so bright lettering and small highlights do not dominate.
    int[][] buckets = new int[512][4];
    int count = 0;
    int red = 0, green = 0, blue = 0;
    int best = 0;
    for (int y = start; y < start + BAND; y++) {
      for (int x = 0; x < GRID; x++) {
        int pixel = bitmap.getPixel(x * (bitmap.getWidth() - 1) / (GRID - 1),
            y * (bitmap.getHeight() - 1) / (GRID - 1));
        if (Color.alpha(pixel) < 180) continue;
        int r = Color.red(pixel), g = Color.green(pixel), b = Color.blue(pixel);
        int bin = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
        int[] bucket = buckets[bin];
        bucket[0]++;
        bucket[1] += r;
        bucket[2] += g;
        bucket[3] += b;
        if (bucket[0] > buckets[best][0]) best = bin;
        count++;
        red += r;
        green += g;
        blue += b;
      }
    }
    if (count == 0) return "#26333B";
    int[] winner = buckets[best];
    int r = (2 * winner[1] / winner[0] + red / count) / 3;
    int g = (2 * winner[2] / winner[0] + green / count) / 3;
    int b = (2 * winner[3] / winner[0] + blue / count) / 3;
    return String.format(Locale.ROOT, "#%02X%02X%02X", r, g, b);
  }
}
