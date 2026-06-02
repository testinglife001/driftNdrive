# social_media_manager/connectors/base_connector.py

from abc import ABC, abstractmethod
import logging

logger = logging.getLogger(__name__)

class BaseConnector(ABC):
    def __init__(self, access_token):
        self.access_token = access_token

    @abstractmethod
    def post_content(self, content, media=[]):
        """Post content to the social platform."""
        pass

    @abstractmethod
    def upload_media(self, media_file):
        """Upload media to platform and return media ID."""
        pass

    @abstractmethod
    def get_analytics(self, post_id):
        """Retrieve engagement metrics for a post."""
        pass