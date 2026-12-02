import UIKit
import StoreKit
import Capacitor

/// Note App Store (version 1.6.0) : la fenêtre système d’Apple (étoiles, avis facultatif), rien d’autre.
/// - Une seule méthode, request(). Elle demande la fenêtre sur la scène active et rend { demande: true }
///   si la demande est partie, { demande: false } sinon (app pas au premier plan, ou déjà demandée depuis
///   le lancement). Apple ne dit jamais si la fenêtre s’est affichée : c’est le système qui décide
///   (au plus 3 fois sur 365 jours) ; elle ne s’affiche jamais dans une version TestFlight.
/// - Le choix du moment est fait par la page (review-prompt-model.js) : après un moment réussi, à un moment
///   calme, jamais au lancement ni dans le geste d’un toucher, et jamais selon la note donnée dans un avis.
/// - Aucune donnée lue ni envoyée, aucun appel réseau, aucun journal. La simple présence de ce plugin active
///   la demande dans le code web (review-prompt.js) ; les apps 1.4 et 1.5, sans lui, ne demandent rien.
@objc(OceanReviewPlugin)
public class OceanReviewPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "OceanReviewPlugin"
    public let jsName = "OceanReview"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "request", returnType: CAPPluginReturnPromise)
    ]

    /// Garde-fou natif : une seule demande par lancement de l’app, même si la page en envoyait plusieurs.
    /// Lu et écrit seulement sur le fil principal.
    private var requested = false

    @objc func request(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self, !self.requested, let scene = self.activeScene() else {
                call.resolve(["demande": false])
                return
            }
            self.requested = true
            if #available(iOS 16.0, *) {
                AppStore.requestReview(in: scene)
            } else {
                // Repli si la cible descend un jour sous iOS 16 (elle est à 16.4 aujourd’hui).
                SKStoreReviewController.requestReview(in: scene)
            }
            call.resolve(["demande": true])
        }
    }

    /// La scène de la page si elle est au premier plan, sinon une autre scène active ; aucune si l’app
    /// passe en arrière-plan (la fenêtre ne doit pas surgir au retour).
    @MainActor private func activeScene() -> UIWindowScene? {
        if let scene = bridge?.viewController?.view.window?.windowScene, scene.activationState == .foregroundActive {
            return scene
        }
        return UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .first { $0.activationState == .foregroundActive }
    }
}
