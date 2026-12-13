package com.adhdeer.v2;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/* Lets the web app ask Android for a battery-optimization exemption.
   Needed because on some phones (ColorOS/Oppo/OnePlus/Realme) scheduled alarms
   are dropped when background activity is restricted, and the per-app battery
   radio in system settings can fail to stick — the system dialog does not. */
@CapacitorPlugin(name = "BattFix")
public class BattFixPlugin extends Plugin {

    private boolean isIgnoring() {
        Context ctx = getContext();
        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        return pm != null && pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("ignoring", isIgnoring());
        call.resolve(ret);
    }

    @PluginMethod
    public void request(PluginCall call) {
        if (isIgnoring()) {
            JSObject ret = new JSObject();
            ret.put("ignoring", true);
            call.resolve(ret);
            return;
        }
        try {
            Context ctx = getContext();
            Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                    Uri.parse("package:" + ctx.getPackageName()));
            getActivity().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("could not open the exemption dialog: " + e.getMessage());
        }
    }
}
