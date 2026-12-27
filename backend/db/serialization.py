"""Convert loaded SQLAlchemy graphs to validated API response shapes."""

from models.monitoring import Environment, Monitor, Project
from schemas.database import EnvironmentData, MonitorData, ProjectData, StatusCheckData


def monitor_data(monitor: Monitor) -> MonitorData:
    return MonitorData(
        id=monitor.id, name=monitor.name, description=monitor.description,
        tag=monitor.tag, url=monitor.url, status=monitor.status,
        status_history=[
            StatusCheckData(status=check.status, timestamp=check.checked_at.timestamp())
            for check in monitor.checks
        ],
    )


def environment_data(environment: Environment) -> EnvironmentData:
    return EnvironmentData(
        id=environment.id, name=environment.name, description=environment.description,
        monitors={monitor.id: monitor_data(monitor) for monitor in environment.monitors},
    )


def project_data(project: Project) -> ProjectData:
    return ProjectData(
        id=project.id, name=project.name, description=project.description,
        environments={environment.id: environment_data(environment) for environment in project.environments},
    )
