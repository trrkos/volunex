# Компоненты фронтенда (страницы и UI)

Документ перечисляет все страницы и UI-компоненты React-приложения: назначение и расположение. Роутинг — в [FRONTEND.md](FRONTEND.md).

## Страницы (components/*.tsx)

| Файл | Назначение |
|------|------------|
| Landing.tsx | Лендинг: герой, блоки о платформе, CTA (вход, регистрация, каталог). |
| Auth.tsx | Логин, регистрация, сброс пароля, смена пароля по токену; табы/формы. |
| Dashboard.tsx | Дашборд волонтёра или организатора (по роли): сводка, ссылки на разделы. |
| Opportunities.tsx | Каталог возможностей: фильтры (поиск, категория, тип), список карточек, пагинация. |
| OpportunityDetails.tsx | Карточка одной возможности: описание, организатор, отзывы, sentiment, форма отзыва, кнопка отклика. |
| Apply.tsx | Форма отклика (one-click или расширенная с полями). |
| CreateEvent.tsx | Создание/редактирование возможности: заголовок, описание, категория, дата, место, тип, места, изображение. |
| MyProjects.tsx | Обёртка/редирект по роли (волонтёр → заявки, организатор → инициативы). |
| Messages.tsx | Список диалогов и выбранный чат: сообщения, отправка, вложения; WebSocket для real-time. |
| ManageApplicants.tsx | Управление заявками по одной возможности: кандидаты, смена статуса, ML-матч. |
| OrgInbox.tsx | Inbox организатора: диалоги по заявкам, назначение, мета, быстрые ответы. |
| OrgTeam.tsx | Команда организации: участники, инвайты; JoinOrgPage — принятие инвайта по /join/:token. |
| OrgVerification.tsx | Форма подачи заявки на верификацию организации (организатор). |
| OrgStatsPage.tsx | Статистика организации. |
| OrganizerFlowPage.tsx | Управление возможностями и заявками организатора (flow). |
| Recommendations.tsx | Рекомендации для волонтёра: карточки с причинами и sentiment boost. |
| HoursCertificates.tsx | Учёт часов волонтёра и генерация сертификатов. |
| AchievementsPage.tsx | Достижения и бейджи пользователя. |
| VolunteerCompleted.tsx | Страница «завершённые» для волонтёра. |
| VolunteerLeaderboard.tsx | Лидерборд волонтёров. |
| Moderation.tsx | Список жалоб, смена статуса, назначение (модератор/админ). |
| ModerationStatsPage.tsx | Статистика модерации. |
| ModerationMyActionsPage.tsx | Мои действия модератора. |
| MyReportsPage.tsx | Мои жалобы (кто подал). |
| ReportModal.tsx | Модалка подачи жалобы (targetType, targetId, текст). |
| ProfilePublic.tsx | Публичный профиль пользователя по id. |
| ProfileMe.tsx | Свой профиль (редактирование). |
| Settings.tsx | Настройки аккаунта (локаль, уведомления). |
| OnboardingWizard.tsx | Онбординг после регистрации (5 шагов). |
| MapPage.tsx | Карта возможностей с маркерами и фильтрами. |
| TermsPage.tsx, PrivacyPage.tsx | Тексты условий и политики. |
| Forbidden.tsx | Страница 403. |
| NotFound.tsx | Страница 404. |
| SuspendedPage.tsx | Страница для заблокированного аккаунта. |

## UI (components/ui/)

| Файл | Назначение |
|------|------------|
| Layouts.tsx | Navbar, Footer, PageContainer; навигационные ссылки по ролям. |
| Button.tsx | Кнопка (варианты: primary, secondary, ghost и т.д.). |
| TextField.tsx, TextAreaField.tsx, SelectField.tsx, Input.tsx | Поля ввода. |
| EmptyState.tsx | Пустое состояние: иконка, заголовок, описание, кнопка. |
| LinkButton.tsx | Кнопка-ссылка. |
| Badge.tsx | Бейдж (тег, статус). |
| NotificationCenter.tsx | Блок уведомлений (колокольчик, список). |
| FormError.tsx | Вывод ошибки формы. |
| PillTabs.tsx | Табы (пилюли). |
| ToggleSwitch.tsx | Переключатель. |
| PageLoader.tsx | Индикатор загрузки страницы. |
| ErrorBoundary.tsx | Перехват ошибок рендера, fallback UI. |
| ToastViewport.tsx, toast.tsx | Тосты (успех/ошибка/инфо). |

## Карта (components/map/)

| Файл | Назначение |
|------|------------|
| AddressSearch.tsx | Поиск адреса (геокодинг). |
| MapControls.tsx | Элементы управления картой. |
| OpportunityMarker.tsx | Маркер возможности на карте. |
| ClusterMarker.tsx | Кластер маркеров. |
| OpportunityPopup.tsx | Попап при клике на маркер. |
| UserLocationMarker.tsx | Маркер текущего местоположения. |
| RadiusFilter.tsx, RadiusCircleLayer.tsx | Фильтр по радиусу и отрисовка круга. |
| MapStats.tsx | Статистика по карте. |
| FakeLocationPicker.tsx | Выбор точки на карте (для создания возможности). |

## Отзывы (components/reviews/)

| Файл | Назначение |
|------|------------|
| ReviewForm.tsx | Форма отзыва: звёзды 1–5, текст, отправка (createReview). |
| SentimentBadge.tsx | Бейдж тональности (positive/neutral/negative, score, количество отзывов). |

## Админка (components/admin/)

| Файл | Назначение |
|------|------------|
| AdminLayout.tsx | Layout админки: сайдбар, пункты меню, Outlet. |
| AdminPages.tsx | Подстраницы: users, moderation, org-verification, settings, audit, analytics, ab-test, export. |
| AdminOrgVerification.tsx | Верификация организаций (админ). |
| AbTestPage.tsx | A/B сравнение (аналитика). |
| VolunteerPicker.tsx | Выбор волонтёра (например для A/B теста). |

Соответствие маршрутов и компонентов — в [FRONTEND.md](FRONTEND.md#роутинг).
