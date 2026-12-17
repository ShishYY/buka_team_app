// Каталог испытаний. Чтобы добавить/изменить задание — правьте только этот файл.
// Поля: id (уникальный, не менять после старта игры!), title, description, points (10–100),
// category (snow | alcohol | social | crazy | team), emoji, alt (необязательно — безалкогольная версия).

export const CATEGORIES = [
    { id: 'all', title: 'Все' },
    { id: 'snow', title: 'Снег и горы' },
    { id: 'alcohol', title: 'Алкогольные' },
    { id: 'social', title: 'Социальные' },
    { id: 'crazy', title: 'Безумные' },
    { id: 'team', title: 'Командные' }
];

export const QUESTS = [
    // ───── Снег и горы (всё — вне трассы и без риска) ─────
    { id: 'snow_olympian', title: 'Снежный олимпиец', description: 'Перепрыгнуть несколько маленьких снежков на ровной площадке вне трассы с лицом чемпиона. Судьи ставят оценки.', points: 20, category: 'snow', emoji: '🏅' },
    { id: 'mountain_shaman', title: 'Горный шаман', description: 'Провести ритуал вызова снегопада: танец, заклинания, жертвоприношение (печенька). Снег должен хотя бы подумать.', points: 30, category: 'snow', emoji: '🔮' },
    { id: 'snowman_double', title: 'Снеговик-двойник', description: 'Слепить снеговика, максимально похожего на одного из друзей, и торжественно вручить ему «паспорт».', points: 30, category: 'snow', emoji: '⛄' },
    { id: 'lift_interview', title: 'Интервью на подъёмнике', description: 'Взять у попутчика на подъёмнике интервью как у звезды мирового уровня. Только с его согласия и в хорошем настроении.', points: 25, category: 'snow', emoji: '🎤' },
    { id: 'snow_sculptor', title: 'Скульптор-авангардист', description: 'Слепить из снега памятник главной ошибке этой поездки и открыть его с торжественной речью.', points: 35, category: 'snow', emoji: '🗿' },
    { id: 'ratrak_paparazzi', title: 'Ратрак-папарацци', description: 'Устроить фотосессию на фоне ратрака, как будто это Ferrari. С безопасного расстояния и не на трассе.', points: 15, category: 'snow', emoji: '🚜' },
    { id: 'weather_forecaster', title: 'Метеоролог-самоучка', description: 'Выйти в «прямой эфир» со склона с прогнозом погоды в стиле федерального телеканала. Обязательна карта из рук.', points: 20, category: 'snow', emoji: '🌨️' },
    { id: 'apres_dance', title: 'Танец у бара', description: 'Станцевать в лыжных ботинках под любую музыку у кафе на склоне. Минимум 30 секунд, без права на смущение.', points: 10, category: 'snow', emoji: '🕺' },

    // ───── Алкогольные (только вечером после катания; очки не зависят от количества выпитого) ─────
    { id: 'jager_snowball', title: 'Егермейстер Мишлен', description: 'Приготовить мини-снежок из пищевого льда с егерем и презентовать его компании как блюдо высокой кухни.', points: 50, category: 'alcohol', emoji: '🥃', alt: 'Снежок из льда с соком или сиропом.' },
    { id: 'alcohol_psychic', title: 'Алкогольный экстрасенс', description: 'С завязанными глазами угадать три напитка по запаху. Достаточно понюхать, пить не обязательно.', points: 40, category: 'alcohol', emoji: '👃', alt: 'Угадать три специи или чая по запаху.' },
    { id: 'bottle_wedding', title: 'Свадьба века', description: 'Организовать свадьбу двух бутылок: ведущий, клятвы, свидетели, первый танец и горько.', points: 45, category: 'alcohol', emoji: '💒', alt: 'Поженить две бутылки лимонада.' },
    { id: 'drunk_notary', title: 'Пьяный нотариус', description: 'Составить и торжественно заверить завещание на бутылку егеря. Подписи свидетелей обязательны.', points: 35, category: 'alcohol', emoji: '📜', alt: 'Завещание на бутылку лимонада.' },
    { id: 'bartender_hell', title: 'Бармен из ада', description: 'Придумать авторский коктейль с максимально абсурдным названием и снять его рекламный ролик.', points: 50, category: 'alcohol', emoji: '🍸', alt: 'Безалкогольный авторский коктейль.' },
    { id: 'alco_auction', title: 'Алкогольный аукцион', description: 'Продать друзьям пустую бутылку как коллекционный экспонат. Минимум три ставки.', points: 35, category: 'alcohol', emoji: '🔨', alt: 'Аукцион на пустую банку из-под колы.' },
    { id: 'jager_funeral', title: 'Похороны егеря', description: 'Провести торжественные похороны пустой бутылки: траурная речь, минута молчания, рыдающая вдова.', points: 40, category: 'alcohol', emoji: '⚰️', alt: 'Похороны пустой бутылки из-под любого напитка.' },
    { id: 'mulled_sommelier', title: 'Сомелье глинтвейна', description: 'Оценить глинтвейн, как сомелье: аромат, послевкусие, «ноты» и история происхождения (придумать).', points: 25, category: 'alcohol', emoji: '🍷', alt: 'Тот же разбор для горячего чая или безалкогольного глинтвейна.' },
    { id: 'toast_poet', title: 'Тост-поэт', description: 'Произнести тост в стихах минимум из восьми строк. Рифма обязательна, пафос приветствуется.', points: 30, category: 'alcohol', emoji: '🥂', alt: 'Тост с любым напитком в руке.' },
    { id: 'canape_art', title: 'Закуска-шедевр', description: 'Собрать из того, что есть в номере, съедобную скульптуру и презентовать её как арт-объект.', points: 25, category: 'alcohol', emoji: '🧀', alt: 'Задание полностью безалкогольное.' },

    // ───── Социальные ─────
    { id: 'secret_agent', title: 'Тайный агент', description: 'Незаметно вставить слово «Егермейстер» в пять разных разговоров так, чтобы никто не заподозрил.', points: 30, category: 'social', emoji: '🕵️' },
    { id: 'mountain_deputy', title: 'Горный депутат', description: 'Произнести предвыборную речь с обещанием бесплатного егеря каждому туристу. Нужны лозунг и рукопожатия.', points: 40, category: 'social', emoji: '🎙️' },
    { id: 'onlyfans_bukovel', title: 'OnlyFans Буковель', description: 'Снять максимально соблазнительную рекламу горнолыжного ботинка. Всё в одежде, весь пафос на месте.', points: 45, category: 'social', emoji: '👢' },
    { id: 'stranger_compliment', title: 'Телемагазин', description: 'Сделать незнакомцу самый пафосный комплимент в стиле телемагазина. Если ему стало приятно, очки ваши.', points: 20, category: 'social', emoji: '📺' },
    { id: 'selfie_legend', title: 'Селфи с легендами', description: 'Сфотографироваться в одинаковой позе с тремя незнакомыми людьми, с их согласия.', points: 25, category: 'social', emoji: '🤳' },
    { id: 'fake_accent', title: 'Иностранный турист', description: 'Целый ужин говорить с официантом на акценте выдуманной страны. Компания не должна выдать вас.', points: 35, category: 'social', emoji: '🌍' },
    { id: 'hotel_critic', title: 'Критик Мишлен', description: 'Написать отзыв о номере или кафе в стиле ресторанного критика XIX века и зачитать вслух.', points: 20, category: 'social', emoji: '🧐' },
    { id: 'motivational_guru', title: 'Мотивационный гуру', description: 'Выступить перед компанией с двухминутной речью о том, как не сдаваться перед первым спуском утра.', points: 25, category: 'social', emoji: '📣' },
    { id: 'fortune_teller', title: 'Гадалка', description: 'Предсказать каждому в компании судьбу на следующий год: максимально конкретно и абсурдно.', points: 30, category: 'social', emoji: '🔭' },

    // ───── Безумные ─────
    { id: 'snowboard_wedding', title: 'Свадьба со сноубордом', description: 'Торжественно сделать предложение руки и сердца своему сноуборду. Желательно с кольцом.', points: 30, category: 'crazy', emoji: '💍' },
    { id: 'national_geo', title: 'Национальная география', description: 'Снять документальный фильм о друге как о редком виде животного. Закадровый голос обязателен.', points: 40, category: 'crazy', emoji: '🦒' },
    { id: 'pots_dj', title: 'Диджей на кастрюлях', description: 'Выступить в роли диджея на кастрюлях и ложках. Минимум минута и один «дроп».', points: 30, category: 'crazy', emoji: '🥁' },
    { id: 'mountain_opera', title: 'Горная опера', description: 'Исполнить оперную арию о потерянной перчатке с драматическими жестами.', points: 25, category: 'crazy', emoji: '🎭' },
    { id: 'sock_theatre', title: 'Театр одного носка', description: 'Поставить спектакль с носком в главной роли. Сюжет: любовь, предательство, стирка.', points: 25, category: 'crazy', emoji: '🧦' },
    { id: 'slow_mo', title: 'Слоу-мо чемпион', description: 'Пройти через холл отеля или кафе в замедленной съёмке, как финал блокбастера, не сломав образ.', points: 20, category: 'crazy', emoji: '🎬' },
    { id: 'kettle_birthday', title: 'День рождения чайника', description: 'Устроить праздник предмету из номера: свечка, поздравления, торт и подарки.', points: 30, category: 'crazy', emoji: '🎂' },
    { id: 'fashion_show', title: 'Подиум в горнолыжке', description: 'Устроить показ мод из самых нелепых сочетаний одежды. Нужен ведущий и жюри.', points: 35, category: 'crazy', emoji: '👗' },
    { id: 'horror_trailer', title: 'Трейлер ужасов', description: 'Снять 30-секундный трейлер хоррора про пропавший ски-пасс. Стоны и зловещая музыка по желанию.', points: 40, category: 'crazy', emoji: '👻' },
    { id: 'legend_task', title: 'Легенда вечера', description: 'Придумать и провернуть собственное безумное испытание, которое единогласно одобрит вся компания.', points: 100, category: 'crazy', emoji: '👑' },

    // ───── Командные ─────
    { id: 'snow_angels', title: 'Ангелы Буковеля', description: 'Всей компанией сделать композицию из снежных ангелов вне трассы. Чтобы сверху читалось слово или рисунок.', points: 40, category: 'team', emoji: '😇' },
    { id: 'living_statue', title: 'Живая скульптура', description: 'Всей командой замереть в позе известной скульптуры на 30 секунд. Зрители должны угадать.', points: 35, category: 'team', emoji: '🗽' },
    { id: 'group_anthem', title: 'Гимн Буковеля', description: 'Сочинить за 5 минут гимн вашей компании и спеть его хором с припевом.', points: 40, category: 'team', emoji: '🎶' },
    { id: 'sync_dance', title: 'Синхронные сугробы', description: 'Станцевать синхронный танец всей компанией хотя бы 15 секунд под одну песню.', points: 35, category: 'team', emoji: '💃' },
    { id: 'short_film', title: 'Фильм за 10 минут', description: 'Снять минутную короткометражку «Ограбление ски-склада»: роли, сюжет и титры за 10 минут.', points: 60, category: 'team', emoji: '🎥' },
    { id: 'board_games', title: 'Вечер настольных игр', description: 'Провести турнир по любой настольной игре. Проигравший исполняет безопасное и необидное желание победителя.', points: 40, category: 'team', emoji: '🎲' },
    { id: 'album_cover', title: 'Обложка альбома', description: 'Сделать групповое фото в стиле обложки рок-альбома 90-х. Название альбома придумать.', points: 30, category: 'team', emoji: '📸' },
    { id: 'chef_team', title: 'Шеф-бригада', description: 'Приготовить ужин, где у каждого своя роль: шеф, су-шеф, критик, официант и шумный гость.', points: 50, category: 'team', emoji: '👨‍🍳' },
    { id: 'treasure_hunt', title: 'Охота за кладом', description: 'Спрятать «клад» (на территории отеля) и нарисовать карту. Другая команда должна его найти.', points: 45, category: 'team', emoji: '🗺️' },
    { id: 'winter_olympics', title: 'Зимняя олимпиада', description: 'Придумать и провести турнир из пяти безопасных дисциплин с медалями и гимном победителя.', points: 100, category: 'team', emoji: '🥇' }
];

export const QUEST_MAP = new Map(QUESTS.map((q) => [q.id, q]));

export function categoryTitle(id) {
    return CATEGORIES.find((c) => c.id === id)?.title ?? id;
}
