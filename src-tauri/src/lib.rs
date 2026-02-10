#[tauri::command]
fn print_receipt(content: String) -> Result<(), String> {
    println!("Printing receipt: {}", content);
    // TODO: Implement actual thermal printing logic via ESC/POS
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_sql::Builder::default().build())
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_opener::init())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![print_receipt])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
