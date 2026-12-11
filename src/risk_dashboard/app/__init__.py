"""Public application factory, loaded only when an application is actually created."""

__all__ = ["create_app"]


def create_app():
    from risk_dashboard.app.bootstrap.app_factory import create_app as factory

    return factory()
