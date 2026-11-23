
export type CircuitInfo = {
    lapLengthM: number,
    firstGrandPrixYear: number,
    description: string,
    lapRecord: CircuitLapRecord | null,
}

export type CircuitLapRecord = {
    timeMs: number,
    driverName: string,
    year: number
}

export type CircuitLastWinner = {
    driverName: string,
}

/* Keyed by OpenF1 `circuit_key`. Lap records count race laps only (not qualifying),
   cross-checked on 2026-11-16 against the fastest race lap of every OpenF1 race 2023–2026.
   Still to run in 2026 at the time of writing: Las Vegas, Lusail, Yas Marina — re-check after. */
const CIRCUITS: Partial<Record<number, CircuitInfo>> = {
    10: { // Melbourne
        lapLengthM: 5278,
        firstGrandPrixYear: 1996,
        description: "Альберт-Парк — напівміська траса навколо озера в парку Мельбурна. Більшу частину року це звичайні дороги, тож на початку вікенду асфальт брудний і слизький. Після реконструкції 2022 року траса стала швидшою, а обгонів побільшало.",
        lapRecord: { timeMs: 79813, driverName: "Charles Leclerc", year: 2024 },
    },
    49: { // Shanghai
        lapLengthM: 5451,
        firstGrandPrixYear: 2004,
        description: "Траса збудована на болотистому ґрунті, тож під неї довелося забити тисячі паль. Її план нагадує ієрогліф 上 («шан»), з якого починається назва міста. Перший поворот закручується майже на 270 градусів, а задня пряма тягнеться понад кілометр.",
        lapRecord: { timeMs: 92238, driverName: "Michael Schumacher", year: 2004 },
    },
    46: { // Suzuka
        lapLengthM: 5807,
        firstGrandPrixYear: 1987,
        description: "Єдина в календарі траса-«вісімка»: дорога перетинає сама себе по мосту. Її збудувала Honda як власний тестовий полігон. Серія швидких «есок» у першому секторі — одна з найскладніших ділянок у Формулі-1.",
        lapRecord: { timeMs: 90965, driverName: "Kimi Antonelli", year: 2025 },
    },
    63: { // Sakhir
        lapLengthM: 5412,
        firstGrandPrixYear: 2004,
        description: "Траса посеред пустелі, яка з 2014 року приймає гонку ввечері під штучним освітленням. Пісок, що його вітер наносить на асфальт, і шорстке покриття швидко зношують шини. Тут же традиційно проходять передсезонні тести.",
        lapRecord: { timeMs: 91447, driverName: "Pedro de la Rosa", year: 2005 },
    },
    149: { // Jeddah
        lapLengthM: 6174,
        firstGrandPrixYear: 2021,
        description: "Найшвидша міська траса календаря: середня швидкість кола перевищує 250 км/год. 27 поворотів, переважно швидких, затиснуті між бетонними стінами на набережній Червоного моря.",
        lapRecord: { timeMs: 90734, driverName: "Lewis Hamilton", year: 2021 },
    },
    151: { // Miami
        lapLengthM: 5412,
        firstGrandPrixYear: 2022,
        description: "Траса прокладена навколо стадіону Hard Rock, домашньої арени команди NFL Miami Dolphins. Довгі прямі чергуються з повільною і вузькою секцією під естакадою.",
        lapRecord: { timeMs: 89708, driverName: "Max Verstappen", year: 2023 },
    },
    23: { // Montreal
        lapLengthM: 4361,
        firstGrandPrixYear: 1978,
        description: "Траса імені Жиля Вільнева на штучному острові Нотр-Дам посеред річки Святого Лаврентія. Довгі прямі й шикани вимагають потужних гальм. Стіна на виході з останньої шикани зветься «Стіною чемпіонів»: у 1999 році в неї врізалися троє чемпіонів світу.",
        lapRecord: { timeMs: 73078, driverName: "Valtteri Bottas", year: 2019 },
    },
    22: { // Monte Carlo
        lapLengthM: 3337,
        firstGrandPrixYear: 1950,
        description: "Найкоротша й найповільніша траса календаря проходить вулицями Монте-Карло. Обігнати тут майже неможливо, тож кваліфікація часто важить більше за гонку. Сам Гран-прі Монако проводиться з 1929 року, а в чемпіонаті світу — з першого сезону.",
        lapRecord: { timeMs: 72909, driverName: "Lewis Hamilton", year: 2021 },
    },
    15: { // Catalunya
        lapLengthM: 4657,
        firstGrandPrixYear: 1991,
        description: "Траса в Монмело під Барселоною роками була головним полігоном зимових тестів, тож команди знають тут кожен поворот. З 2023 року останній сектор повернувся до старої конфігурації, без повільної шикани. З 2026-го етап називається Гран-прі Барселони: Гран-прі Іспанії переїхало до Мадрида.",
        lapRecord: { timeMs: 75743, driverName: "Oscar Piastri", year: 2025 },
    },
    19: { // Spielberg
        lapLengthM: 4318,
        firstGrandPrixYear: 1970,
        description: "Найкоротше за часом коло в календарі: лише 10 поворотів на схилах Штирії. Перші гонки тут проходили на довшому й швидшому Естеррайхринзі, а нинішню вкорочену конфігурацію використовують з 1997 року.",
        lapRecord: { timeMs: 65619, driverName: "Carlos Sainz", year: 2020 },
    },
    2: { // Silverstone
        lapLengthM: 5891,
        firstGrandPrixYear: 1950,
        description: "Колишній аеродром Королівських ВПС, де у 1950 році відбувся найперший Гран-прі чемпіонату світу Формули-1. Зв'язка швидких поворотів Maggotts–Becketts–Chapel — одне з найсуворіших випробувань аеродинаміки в календарі.",
        lapRecord: { timeMs: 87097, driverName: "Max Verstappen", year: 2020 },
    },
    7: { // Spa-Francorchamps
        lapLengthM: 7004,
        firstGrandPrixYear: 1950,
        description: "Найдовша траса календаря петляє лісами Арденн. Її символ — зв'язка О-Руж — Радійон з крутим підйомом одразу після старту. Погода тут настільки мінлива, що на одній частині кола може йти дощ, а на іншій бути сухо.",
        lapRecord: { timeMs: 104701, driverName: "Sergio Pérez", year: 2024 },
    },
    4: { // Hungaroring
        lapLengthM: 4381,
        firstGrandPrixYear: 1986,
        description: "Вузька й звивиста траса в долині під Будапештом, яку часто називають «Монако без стін». Обганяти складно, а літня спека виснажує і пілотів, і шини. У 1986 році це був перший Гран-прі по той бік «залізної завіси».",
        lapRecord: { timeMs: 76627, driverName: "Lewis Hamilton", year: 2020 },
    },
    55: { // Zandvoort
        lapLengthM: 4259,
        firstGrandPrixYear: 1952,
        description: "Траса серед дюн на березі Північного моря. У 2021 році повернулася до календаря після перерви з 1985-го — з крутими віражами, зокрема останнім поворотом з нахилом 18 градусів.",
        lapRecord: { timeMs: 71097, driverName: "Lewis Hamilton", year: 2021 },
    },
    39: { // Monza
        lapLengthM: 5793,
        firstGrandPrixYear: 1950,
        description: "«Храм швидкості»: найшвидша траса календаря, де болід більшу частину кола йде на повному газу. Гран-прі Італії проходить тут з першого сезону чемпіонату — виняток лише 1980 рік, коли його приймала Імола. Поруч досі стоять залишки старого овалу з віражами.",
        lapRecord: { timeMs: 80901, driverName: "Lando Norris", year: 2025 },
    },
    153: { // Madring
        lapLengthM: 5414,
        firstGrandPrixYear: 2026,
        description: "Нова гібридна траса в Мадриді: частина кола йде вулицями довкола виставкового центру IFEMA, частина — спеціально збудованими ділянками. Головна родзинка — крутий віраж La Monumental. Це перший Гран-прі Іспанії під Мадридом з 1981 року, коли гонка проходила на Харамі.",
        lapRecord: { timeMs: 95587, driverName: "George Russell", year: 2026 },
    },
    144: { // Baku
        lapLengthM: 6003,
        firstGrandPrixYear: 2016,
        description: "Міська траса, що поєднує понад двокілометрову пряму вздовж Каспію з вузькою ділянкою біля мурів Старого міста — найвужче місце має близько 7,6 метра. Перша гонка тут у 2016 році називалася Гран-прі Європи.",
        lapRecord: { timeMs: 103009, driverName: "Charles Leclerc", year: 2019 },
    },
    12: { // Sepang (OpenF1 labels it "Kuala Lumpur")
        lapLengthM: 5543,
        firstGrandPrixYear: 1999,
        description: "Сепанг біля аеропорту Куала-Лумпура приймав Гран-прі Малайзії з 1999 по 2017 рік. Спека, вологість і тропічні зливи роблять його одним з найважчих етапів для пілотів. У 2026 році траса одноразово повернулася в календар: сюди перенесли Гран-прі Бахрейну.",
        lapRecord: { timeMs: 94223, driverName: "Juan Pablo Montoya", year: 2004 },
    },
    61: { // Singapore
        lapLengthM: 4940,
        firstGrandPrixYear: 2008,
        description: "Тут у 2008 році відбулася перша нічна гонка в історії Формули-1. Вулиці Марина-Бей, задушлива вологість і майже дві години гонки роблять цей етап одним з найвиснажливіших фізично. У 2023 році коло скоротили, прибравши повільну секцію під трибуною.",
        lapRecord: { timeMs: 93808, driverName: "Lewis Hamilton", year: 2025 },
    },
    9: { // Austin
        lapLengthM: 5513,
        firstGrandPrixYear: 2012,
        description: "Перша в США траса, збудована спеціально для Формули-1. Після старту дорога круто йде вгору до першого повороту, а «ески» першого сектора натхненні класичними ділянками Сільверстоуна.",
        lapRecord: { timeMs: 96169, driverName: "Charles Leclerc", year: 2019 },
    },
    65: { // Mexico City
        lapLengthM: 4304,
        firstGrandPrixYear: 1963,
        description: "Траса імені братів Родрігес лежить на висоті понад 2200 метрів: розріджене повітря зменшує притискну силу й погіршує охолодження. Фінальна секція проходить через бейсбольний стадіон з величезними трибунами.",
        lapRecord: { timeMs: 77774, driverName: "Valtteri Bottas", year: 2021 },
    },
    14: { // Interlagos
        lapLengthM: 4309,
        firstGrandPrixYear: 1973,
        description: "Траса імені Жозе Карлоса Пасі в Сан-Паулу, одна з небагатьох, де їздять проти годинникової стрілки. Перепади висот і мінлива погода тут часто перевертають гонку з ніг на голову. Зв'язка поворотів одразу після старту носить ім'я Сенни.",
        lapRecord: { timeMs: 70540, driverName: "Valtteri Bottas", year: 2018 },
    },
    152: { // Las Vegas
        lapLengthM: 6201,
        firstGrandPrixYear: 2023,
        description: "Нічна гонка вулицями Лас-Вегаса, найдовша пряма якої проходить Стріпом повз знамениті казино. Холодні листопадові ночі в пустелі ускладнюють прогрів шин. Формула-1 бувала тут і у 1981–1982 роках, але тоді на парковці готелю Caesars Palace.",
        lapRecord: { timeMs: 93365, driverName: "Max Verstappen", year: 2025 },
    },
    150: { // Lusail
        lapLengthM: 5419,
        firstGrandPrixYear: 2021,
        description: "Траса в пустелі під Дохою, збудована для мотогонок. Довга послідовність швидких поворотів середньої швидкості дуже навантажує шини — настільки, що у 2023 році для них обмежили довжину відрізків.",
        lapRecord: { timeMs: 82384, driverName: "Lando Norris", year: 2024 },
    },
    70: { // Yas Marina
        lapLengthM: 5281,
        firstGrandPrixYear: 2009,
        description: "Траса на острові Яс в Абу-Дабі, яка здебільшого закриває сезон. Гонка стартує на заході сонця і фінішує вже в темряві. У 2021 році коло перебудували, щоб полегшити обгони.",
        lapRecord: { timeMs: 85637, driverName: "Kevin Magnussen", year: 2024 },
    },
    6: { // Imola — not on the 2026 calendar, but 2024–2025 weekends still have pages
        lapLengthM: 4909,
        firstGrandPrixYear: 1980,
        description: "Автодром імені Енцо і Діно Феррарі — класична траса старого типу: вузька, швидка, з гравієм замість широких зон вильоту. Тут проходили Гран-прі Сан-Марино, а після повернення в календар у 2020 році — Гран-прі Емілії-Романьї.",
        lapRecord: { timeMs: 75484, driverName: "Lewis Hamilton", year: 2020 },
    },
}

export function getCircuitInfo(circuitKey: number): CircuitInfo | null {
    return CIRCUITS[circuitKey] ?? null
}