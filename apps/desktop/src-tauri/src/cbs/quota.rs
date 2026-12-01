pub const LIMIT_PER_DAY: i32 = 4;

pub fn restante(count: i32) -> i32 {
    (LIMIT_PER_DAY - count).max(0)
}

pub fn pode_consultar(count: i32) -> bool {
    count < LIMIT_PER_DAY
}

pub fn hoje_local() -> String {
    chrono::Local::now().format("%Y-%m-%d").to_string()
}