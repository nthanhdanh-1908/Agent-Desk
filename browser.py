"""Trình duyệt WebView2 đặt đè lên khung bên phải, mỗi tab dự án một trình duyệt."""
import base64, json


class Browser:
    def __init__(self, folder):
        self.window, self._views, self._folder = None, {}, str(folder)

    def _ui(self, work):
        from System import Action
        box = {}

        def run():
            try:
                box["value"] = work()
            except Exception as error:
                box["error"] = error

        self.window.native.Invoke(Action(run))
        if "error" in box:
            raise box["error"]
        return box.get("value")

    def _create(self, tab, url):
        from Microsoft.Web.WebView2.WinForms import CoreWebView2CreationProperties, WebView2
        from System import Uri
        view = self._views[tab] = WebView2()
        props = CoreWebView2CreationProperties()
        props.UserDataFolder = self._folder
        view.CreationProperties = props
        self.window.native.Controls.Add(view)
        view.Source = Uri(url or "about:blank")
        return view

    def layout(self, tab, rect, url):
        def apply():
            from System.Drawing import Rectangle
            for key, view in self._views.items():
                if key != tab or not rect:
                    view.Visible = False
            if rect:
                view = self._views.get(tab) or self._create(tab, url)
                view.Bounds = Rectangle(*[int(v) for v in rect])
                view.Visible = True
                view.BringToFront()
        self._ui(apply)

    def close_prefix(self, prefix):
        def run():
            keys = [k for k in self._views if k.startswith(prefix)]
            for k in keys:
                view = self._views.pop(k)
                self.window.native.Controls.Remove(view)
                view.Dispose()
            return ""
        return self._ui(run)

    def go(self, tab, action, value):
        if action == "close_prefix":
            return self.close_prefix(value or tab)
        def run():
            from System import Uri
            view = self._views.get(tab)
            if view is None:
                return ""
            if action == "close":
                self.window.native.Controls.Remove(view)
                view.Dispose()
                del self._views[tab]
                return ""
            if action == "url":
                view.Source = Uri(value)
            elif action == "back" and view.CanGoBack:
                view.GoBack()
            elif action == "forward" and view.CanGoForward:
                view.GoForward()
            elif action == "reload":
                view.Reload()
            elif action == "devtools" and view.CoreWebView2:
                view.CoreWebView2.OpenDevToolsWindow()
            return view.Source.ToString() if view.Source else ""
        return self._ui(run)

    def capture(self, tab):
        from Microsoft.Web.WebView2.Core import CoreWebView2CapturePreviewImageFormat as Format
        from System.IO import MemoryStream
        stream = MemoryStream()
        task = self._ui(lambda: self._views[tab].CoreWebView2.CapturePreviewAsync(Format.Png, stream))
        return base64.b64encode(bytes(stream.ToArray())).decode() if task.Wait(10000) else ""

    def script(self, tab, code):
        task = self._ui(lambda: self._views[tab].CoreWebView2.ExecuteScriptAsync(code))
        return json.loads(task.Result) if task.Wait(5000) else None
