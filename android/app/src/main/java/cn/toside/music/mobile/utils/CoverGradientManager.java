package cn.toside.music.mobile.utils;

import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.view.View;

import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.uimanager.SimpleViewManager;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.annotations.ReactProp;

public class CoverGradientManager extends SimpleViewManager<View> {
  @Override
  public String getName() {
    return "LXCoverGradient";
  }

  @Override
  protected View createViewInstance(ThemedReactContext context) {
    return new View(context);
  }

  @ReactProp(name = "colors")
  public void setColors(View view, ReadableArray values) {
    if (values == null || values.size() < 2) {
      view.setBackground(null);
      return;
    }
    int[] colors = new int[values.size()];
    for (int i = 0; i < colors.length; i++) colors[i] = Color.parseColor(values.getString(i));
    view.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, colors));
  }
}
