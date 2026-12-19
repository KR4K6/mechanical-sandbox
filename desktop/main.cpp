#include <QApplication>
#include <QDir>
#include <QFileDialog>
#include <QFileInfo>
#include <QMessageBox>
#include <QStandardPaths>
#include <QWebEngineDownloadRequest>
#include <QWebEngineProfile>
#include <QWebEngineView>
int main(int argc, char **argv) {
  QApplication app(argc, argv);
  app.setApplicationName("Mechanical Sandbox");
  QWebEngineView view;
  auto *profile = view.page()->profile();
  QObject::connect(
      profile, &QWebEngineProfile::downloadRequested, &view,
      [&view](QWebEngineDownloadRequest *item) {
        auto file = QFileDialog::getSaveFileName(
            &view, QStringLiteral("Сохранить"),
            QStandardPaths::writableLocation(QStandardPaths::DownloadLocation) +
                "/" + item->downloadFileName());
        if (file.isEmpty()) {
          item->cancel();
          return;
        }
        QFileInfo info(file);
        item->setDownloadDirectory(info.absolutePath());
        item->setDownloadFileName(info.fileName());
        item->accept();
      });
  auto html =
      QDir(QCoreApplication::applicationDirPath()).filePath("index.html");
  if (!QFileInfo::exists(html)) {
    QMessageBox::critical(nullptr, "Mechanical Sandbox", html + " not found");
    return 1;
  }
  view.resize(1320, 850);
  view.setWindowTitle("Mechanical Sandbox");
  view.load(QUrl::fromLocalFile(html));
  view.show();
  return app.exec();
}
