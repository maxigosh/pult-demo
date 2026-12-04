<?php
// Давенталь — приём заявок с форм сайта. Пересылает заявку на почту и/или в Telegram.
// Настройки — в config.php рядом с этим файлом (пример: config.example.php).
header('Content-Type: application/json; charset=utf-8');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); echo '{"ok":false}'; exit; }

$cfg = @include __DIR__ . '/config.php';
if (!is_array($cfg)) { http_response_code(500); echo '{"ok":false,"error":"config"}'; exit; }

// Защита от ботов: скрытое поле должно быть пустым, форма не должна отправляться мгновенно
if (!empty($_POST['website'])) { echo '{"ok":true}'; exit; }
$t = (int)($_POST['_t'] ?? 0);
if ($t > 0 && (time() * 1000 - $t) < 1200) { echo '{"ok":true}'; exit; }

// Простое ограничение частоты: не больше 5 заявок с одного IP за 10 минут
$ip = $_SERVER['REMOTE_ADDR'] ?? '0';
$rl = sys_get_temp_dir() . '/davental_rl_' . md5($ip);
$hits = array_filter(array_map('intval', @file($rl) ?: []), fn($x) => $x > time() - 600);
if (count($hits) >= 5) { http_response_code(429); echo '{"ok":false,"error":"rate"}'; exit; }
$hits[] = time(); @file_put_contents($rl, implode("\n", $hits));

$clean = fn($s) => trim(mb_substr(strip_tags((string)$s), 0, 2000));
$form = $clean($_POST['_form'] ?? 'Заявка');
$page = $clean($_POST['_page'] ?? '');
$fields = json_decode($_POST['_fields'] ?? '[]', true) ?: [];

$lines = [];
foreach ($fields as $f) {
  $k = $clean($f['label'] ?? ''); $v = $clean($f['value'] ?? '');
  if ($k !== '' && $v !== '') $lines[] = "$k: $v";
}
if (!$lines) { http_response_code(400); echo '{"ok":false,"error":"empty"}'; exit; }

$site = $_SERVER['HTTP_HOST'] ?? 'сайт';
$text = "Новая заявка с сайта $site\nФорма: $form\nСтраница: $page\n\n" . implode("\n", $lines)
      . "\n\nВремя: " . date('d.m.Y H:i') . "\nIP: $ip";

$sent = false;
if (!empty($cfg['email'])) {
  $subject = '=?UTF-8?B?' . base64_encode("Заявка: $form") . '?=';
  $from = $cfg['from'] ?? ('noreply@' . preg_replace('/^www\./', '', $site));
  $headers = "From: $from\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit";
  foreach ((array)$cfg['email'] as $to) $sent = @mail($to, $subject, $text, $headers) || $sent;
}
if (!empty($cfg['tg_token']) && !empty($cfg['tg_chat'])) {
  foreach ((array)$cfg['tg_chat'] as $chat) {
    $ctx = stream_context_create(['http' => ['method' => 'POST', 'timeout' => 10,
      'header' => "Content-Type: application/x-www-form-urlencoded\r\n",
      'content' => http_build_query(['chat_id' => $chat, 'text' => $text])]]);
    $r = @file_get_contents('https://api.telegram.org/bot' . $cfg['tg_token'] . '/sendMessage', false, $ctx);
    if ($r && strpos($r, '"ok":true') !== false) $sent = true;
  }
}
// Резервная копия всех заявок в файл вне публичной папки, если указан путь
if (!empty($cfg['log'])) @file_put_contents($cfg['log'], $text . "\n----\n", FILE_APPEND | LOCK_EX);

if (!$sent && empty($cfg['log'])) { http_response_code(502); echo '{"ok":false,"error":"send"}'; exit; }
echo '{"ok":true}';
