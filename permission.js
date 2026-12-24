(function () {
  var btn = document.getElementById('grant');
  var msg = document.getElementById('msg');

  btn.addEventListener('click', function () {
    btn.disabled = true;
    msg.removeAttribute('data-tone');
    msg.textContent = '等待浏览器授权…';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      msg.setAttribute('data-tone', 'err');
      msg.textContent = '当前浏览器不支持麦克风';
      btn.disabled = false;
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true, video: false }).then(function (stream) {
      // 只为拿到授权，立刻释放设备，避免留下录音指示
      try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      msg.setAttribute('data-tone', 'ok');
      msg.textContent = '已授权，可以关闭此标签页。';
      setTimeout(function () {
        try {
          if (window.chrome && chrome.tabs) {
            chrome.tabs.getCurrent(function (tab) { if (tab && tab.id) chrome.tabs.remove(tab.id); });
          }
        } catch (e) {}
      }, 1200);
    }).catch(function (err) {
      var name = err && err.name;
      msg.setAttribute('data-tone', 'err');
      msg.textContent = (name === 'NotAllowedError' || name === 'PermissionDeniedError')
        ? '权限被拒绝。请在地址栏站点信息或 chrome://settings/content/microphone 中改为“允许”。'
        : '无法访问麦克风：' + (name || '未知错误');
      btn.disabled = false;
    });
  });
})();
